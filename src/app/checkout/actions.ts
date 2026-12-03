'use server';

import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { and, eq, isNull } from 'drizzle-orm';

import { db } from '@/db/client';
import {
  cartItems,
  carts,
  customers,
  inventoryItems,
  inventoryLevels,
  inventoryReservations,
  orderEvents,
  newsletterSubscribers,
  orderLineItems,
  orders,
  taxLines as taxLinesTable,
} from '@/db/schema';
import { site } from '@/config/site';
import { RECENT_ORDERS_COOKIE } from '@/lib/order-cookies';
import { calculateTotals, getCart } from '@/lib/cart';
import { runMaintenanceQuietly } from '@/lib/maintenance';
import { getPaymentSecrets } from '@/lib/payments';
import { createRazorpayPaymentLink } from '@/lib/razorpay';
import { LIMITS, check, clientIp } from '@/lib/rate-limit';
import { buildTaxLines, isIntraState } from '@/lib/tax';
import {
  checkoutSchema,
  firstError,
  formObject,
} from '@/lib/validation';

export type CheckoutState = { error?: string };

const DEFAULT_LOCATION_ID = 1;

export async function placeOrder(
  _previous: CheckoutState,
  formData: FormData,
): Promise<CheckoutState> {
  /* ---- stop the same order being placed twice -------------------- */

  /* The browser sends a key with the form and keeps sending the same
   * one until the order succeeds. A double tap, a flaky connection or
   * a retried request therefore collides on the unique index and we
   * return the order that already exists instead of cutting a second
   * one. Without this, two taps can mean two dresses packed. */
  const idempotencyKey =
    String(formData.get('idempotencyKey') ?? '').trim().slice(0, 64) || null;

  /* The marketing box, read as a separate decision from the order.
   * Unticked means unticked: absent is a no, not a maybe. */
  const marketingOptIn = formData.get('marketingOptIn') === 'yes';

  if (idempotencyKey) {
    const [existing] = await db
      .select({ orderNumber: orders.orderNumber })
      .from(orders)
      .where(eq(orders.idempotencyKey, idempotencyKey))
      .limit(1);

    if (existing) {
      // Already placed. Send them to the order they actually have.
      redirect(`/order/${existing.orderNumber}`);
    }
  }

  /* Per IP. Deliberately generous and fails open: someone whose card
   * details were wrong twice is a customer, not an attacker, and a
   * database wobble must never stop a sale. */
  const ip = await clientIp();
  const gate = await check({ bucket: `checkout:ip:${ip}`, ...LIMITS.checkout });
  if (!gate.ok) {
    return {
      error:
        'That is a lot of attempts in a short time. Please wait a moment, or message us on WhatsApp and we will place the order for you.',
    };
  }

  /* ---- validate the customer's details --------------------------- */

  /* One schema, shared with the JSON API the mobile app will use, so
   * the two cannot drift into accepting different things. It also
   * normalises as it goes: the phone arrives as "98765 43210" and
   * leaves as "+919876543210". */
  const parsed = checkoutSchema.safeParse(formObject(formData));
  if (!parsed.success) {
    return { error: firstError(parsed.error) };
  }

  const {
    fullName,
    email: emailRaw,
    phone,
    line1,
    line2,
    city,
    state: stateName,
    pincode,
    note,
  } = parsed.data;

  /* Release anything held by orders that were never paid for, before
   * we look at what is available. An expired hold may be on the very
   * size this buyer wants. */
  await runMaintenanceQuietly();

  /* ---- price the basket from the database ------------------------ */

  const cart = await getCart(stateName);
  if (!cart.id || cart.lines.length === 0) {
    return { error: 'Your bag is empty.' };
  }
  if (cart.adjustments.length > 0) {
    return {
      error:
        'Something in your bag changed while you were checking out. Please review it and try again.',
    };
  }

  const totals = calculateTotals(cart.lines, stateName);
  const intraState = isIntraState(stateName, site.commerce.sellerState);

  const shippingAddress = {
    fullName,
    phone,
    line1,
    line2: line2 || null,
    city,
    state: stateName,
    pincode,
    country: 'IN',
  };

  let orderNumber = '';

  try {
    await db.transaction(async (tx) => {
      /* ---- hold the stock -------------------------------------- */

      for (const line of cart.lines) {
        // Back-ordered pieces are cut to order; nothing to hold.
        if (!Number.isFinite(line.available)) continue;

        const levels = await tx
          .select({
            id: inventoryLevels.id,
            stocked: inventoryLevels.stockedQuantity,
            reserved: inventoryLevels.reservedQuantity,
          })
          .from(inventoryLevels)
          .innerJoin(
            inventoryItems,
            eq(inventoryItems.id, inventoryLevels.inventoryItemId),
          )
          .where(eq(inventoryItems.variantId, line.variantId))
          .limit(1)
          /* The whole point. Locking the row means two people checking
           * out with the last size M serialise here, and the second one
           * sees the first one's reservation. Without it they both read
           * "1 available" and both succeed. */
          .for('update');

        const level = levels[0];
        const availableNow = level ? level.stocked - level.reserved : 0;

        if (!level || availableNow < line.quantity) {
          throw new Error(
            `${line.name} (${line.size}) just sold out. Please adjust your bag.`,
          );
        }

        await tx
          .update(inventoryLevels)
          .set({
            reservedQuantity: level.reserved + line.quantity,
            updatedAt: new Date(),
          })
          .where(eq(inventoryLevels.id, level.id));
      }

      /* ---- customer -------------------------------------------- */

      const existing = await tx
        .select({ id: customers.id })
        .from(customers)
        .where(eq(customers.phoneE164, phone))
        .limit(1);

      let customerId: number;
      const [firstName, ...rest] = fullName.split(/\s+/);

      if (existing[0]) {
        customerId = existing[0].id;
        await tx
          .update(customers)
          .set({
            firstName: firstName ?? fullName,
            lastName: rest.join(' ') || null,
            email: emailRaw || null,
            updatedAt: new Date(),
          })
          .where(eq(customers.id, customerId));
      } else {
        const [inserted] = await tx.insert(customers).values({
          phoneE164: phone,
          email: emailRaw || null,
          firstName: firstName ?? fullName,
          lastName: rest.join(' ') || null,
          state: 'guest',
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        customerId = inserted.insertId;
      }

      /* ---- order ------------------------------------------------ */

      const placeholder = `pending-${crypto.randomBytes(8).toString('hex')}`;

      const [orderInsert] = await tx.insert(orders).values({
        orderNumber: placeholder,
        idempotencyKey,
        customerId,
        email: emailRaw || null,
        phone,
        channel: 'web',
        status: 'open',
        // No gateway yet: payment is arranged on WhatsApp.
        financialStatus: 'pending',
        fulfillmentStatus: 'unfulfilled',
        taxesIncluded: true,
        subtotalPaise: totals.subtotalPaise,
        shippingTotalPaise: totals.shippingPaise,
        taxTotalPaise: totals.taxTotalPaise,
        totalPaise: totals.totalPaise,
        shippingAddress,
        billingAddress: shippingAddress,
        customerNote: note || null,
        placedAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const orderId = orderInsert.insertId;
      orderNumber = `YM-${new Date().getFullYear()}-${String(orderId).padStart(4, '0')}`;

      await tx
        .update(orders)
        .set({ orderNumber })
        .where(eq(orders.id, orderId));

      /* ---- lines, each a snapshot of the sale -------------------- */

      for (const line of cart.lines) {
        const [lineInsert] = await tx.insert(orderLineItems).values({
          orderId,
          variantId: line.variantId,
          nameSnapshot: line.name,
          skuSnapshot: line.sku,
          sizeSnapshot: line.size,
          hsnCodeSnapshot: line.hsnCode,
          imageSnapshot: line.image,
          unitPricePaise: line.unitPricePaise,
          quantity: line.quantity,
          lineTotalPaise: line.lineTotalPaise,
          taxTotalPaise: buildTaxLines({
            amountPaise: line.lineTotalPaise,
            rateBp: line.taxRateBp,
            intraState,
          }).reduce((sum, tax) => sum + tax.amountPaise, 0),
        });

        const lineId = lineInsert.insertId;

        for (const tax of buildTaxLines({
          amountPaise: line.lineTotalPaise,
          rateBp: line.taxRateBp,
          intraState,
        })) {
          await tx.insert(taxLinesTable).values({
            orderId,
            ownerType: 'line_item',
            ownerId: lineId,
            title: tax.title,
            rateBp: tax.rateBp,
            amountPaise: tax.amountPaise,
          });
        }

        if (Number.isFinite(line.available)) {
          await tx.insert(inventoryReservations).values({
            variantId: line.variantId,
            locationId: DEFAULT_LOCATION_ID,
            quantity: line.quantity,
            orderId,
            lineItemId: lineId,
            createdAt: new Date(),
          });
        }
      }

      /* ---- history and cart ------------------------------------- */

      await tx.insert(orderEvents).values({
        orderId,
        type: 'placed',
        toValue: 'open',
        message: `Placed on the website. ${cart.lines.length} line(s), stock reserved.`,
        actor: 'customer',
        createdAt: new Date(),
      });

      await tx
        .update(carts)
        .set({ completedAt: new Date(), updatedAt: new Date() })
        .where(and(eq(carts.id, cart.id!), isNull(carts.completedAt)));

      await tx.delete(cartItems).where(eq(cartItems.cartId, cart.id!));
    });
  } catch (error) {
    const message =
      error instanceof Error && error.message.includes('sold out')
        ? error.message
        : 'We could not place that order. Nothing has been charged. Please try again.';
    console.error('[checkout] placeOrder failed', error);
    return { error: message };
  }

  /* Remember it briefly so the confirmation page opens without asking
   * for a phone number. Not a credential - the order page also accepts
   * the number, and shows nothing without one of the two. */
  const store = await cookies();
  const previous = store.get(RECENT_ORDERS_COOKIE)?.value ?? '';
  const list = [orderNumber, ...previous.split(',').filter(Boolean)].slice(0, 10);
  store.set(RECENT_ORDERS_COOKIE, list.join(','), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  });

  // Clear the bag cookie so a refresh does not resurrect the old cart.
  store.delete('yandme_cart');

  /* The marketing consent, recorded separately from the order and
   * only if it was actually given.
   *
   * Deliberately after the order is safe: a failure to record a
   * mailing-list preference must never cost someone their purchase,
   * so it is wrapped and swallowed. The consent columns follow the
   * shape the DPDP Act expects you to be able to produce on request -
   * what was agreed, when, and where it came from. */
  if (marketingOptIn && emailRaw) {
    try {
      const now = new Date();
      await db
        .insert(newsletterSubscribers)
        .values({
          email: emailRaw,
          token: crypto.randomBytes(24).toString('hex'),
          status: 'subscribed',
          optInLevel: 'single_opt_in',
          source: 'checkout',
          consentUpdatedAt: now,
          createdAt: now,
          updatedAt: now,
        })
        .onDuplicateKeyUpdate({
          set: {
            status: 'subscribed',
            unsubscribedAt: null,
            consentUpdatedAt: now,
            updatedAt: now,
          },
        });
    } catch {
      // The order stands regardless.
    }
  }

  /* ---- hand over to the gateway, if there is one ------------------
   *
   * Everything above has already happened: the order exists, the
   * stock is held, the bag is emptied. That ordering is deliberate.
   * A gateway that is slow, misconfigured or down must not be able to
   * cost someone their purchase - so if anything below fails we fall
   * through to the order page, where payment can be arranged over
   * WhatsApp exactly as it is today.
   *
   * With Razorpay disabled, which is how it ships, this block does
   * nothing at all and checkout behaves byte for byte as it did
   * before. The `enabled` flag in the admin is the only switch.
   *
   * A hosted page rather than an in-page modal: the modal needs a
   * third-party script, an iframe and cross-origin XHR, and this
   * site's Content Security Policy allows none of the three. See the
   * note in src/lib/razorpay.ts. */
  let payUrl: string | null = null;

  try {
    const secrets = await getPaymentSecrets();

    if (secrets.enabled && secrets.keyId && secrets.keySecret) {
      const link = await createRazorpayPaymentLink(
        { keyId: secrets.keyId, keySecret: secrets.keySecret },
        {
          amountPaise: totals.totalPaise,
          referenceId: orderNumber,
          description: `Order ${orderNumber} · ${site.name}`,
          callbackUrl: `${site.url}/api/razorpay/return?order=${encodeURIComponent(orderNumber)}`,
          /* Prefills the payment page. `notify` is off in the client,
           * so Razorpay will not message them on our behalf. */
          customer: {
            name: fullName,
            contact: phone,
            ...(emailRaw ? { email: emailRaw } : {}),
          },
        },
      );

      /* Stored before the redirect, because the webhook may arrive
       * before the customer's browser comes back - and it finds the
       * order by this id. */
      await db
        .update(orders)
        .set({
          paymentGateway: 'razorpay',
          gatewayOrderId: link.id,
          updatedAt: new Date(),
        })
        .where(eq(orders.orderNumber, orderNumber));

      payUrl = link.short_url;
    }
  } catch (error) {
    /* Logged, not surfaced. The order stands. */
    console.error('[checkout] could not create a payment link', error);
  }

  /* Outside the try: redirect() signals by throwing, so calling it in
   * there would be caught by our own handler and swallowed. */
  redirect(payUrl ?? `/order/${orderNumber}`);
}
