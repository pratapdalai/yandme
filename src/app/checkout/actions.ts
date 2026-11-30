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
  orderLineItems,
  orders,
  taxLines as taxLinesTable,
} from '@/db/schema';
import { site } from '@/config/site';
import { RECENT_ORDERS_COOKIE } from '@/lib/order-cookies';
import { calculateTotals, getCart } from '@/lib/cart';
import { runMaintenanceQuietly } from '@/lib/maintenance';
import {
  buildTaxLines,
  isIndianState,
  isIntraState,
  isValidPincode,
  toE164Indian,
} from '@/lib/tax';

export type CheckoutState = { error?: string };

const DEFAULT_LOCATION_ID = 1;

function field(formData: FormData, name: string, max = 240): string {
  return String(formData.get(name) ?? '')
    .trim()
    .slice(0, max);
}

export async function placeOrder(
  _previous: CheckoutState,
  formData: FormData,
): Promise<CheckoutState> {
  /* ---- validate the customer's details --------------------------- */

  const fullName = field(formData, 'fullName', 120);
  const emailRaw = field(formData, 'email', 255).toLowerCase();
  const phoneRaw = field(formData, 'phone', 20);
  const line1 = field(formData, 'line1');
  const line2 = field(formData, 'line2');
  const city = field(formData, 'city', 120);
  const stateName = field(formData, 'state', 120);
  const pincode = field(formData, 'pincode', 12);
  const note = field(formData, 'note', 1000);

  if (fullName.length < 2) return { error: 'Please give us your full name.' };

  const phone = toE164Indian(phoneRaw);
  if (!phone) {
    return { error: 'That phone number does not look like an Indian mobile.' };
  }
  if (emailRaw && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(emailRaw)) {
    return { error: 'That email address does not look right.' };
  }
  if (line1.length < 4) return { error: 'Please give us a street address.' };
  if (city.length < 2) return { error: 'Please give us a city.' };
  if (!isIndianState(stateName)) return { error: 'Please choose your state.' };
  if (!isValidPincode(pincode)) {
    return { error: 'A PIN code is six digits and cannot start with zero.' };
  }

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

  redirect(`/order/${orderNumber}`);
}
