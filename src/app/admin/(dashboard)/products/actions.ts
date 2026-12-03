'use server';

import { eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { db } from '@/db/client';
import {
  auditLog,
  inventoryItems,
  inventoryLevels,
  productVariants,
  products,
} from '@/db/schema';
import { getSessionUser } from '@/lib/admin-session';
import { can } from '@/lib/permissions';
import {
  SIZES,
  isSizeName,
  rupeesToPaise,
  slugifyHandle,
  toLines,
} from '@/lib/product-authoring';
import { createProductRecord } from '@/lib/product-create';

export type SaveState = { ok?: boolean; error?: string; savedAt?: string };

const STATUSES = ['draft', 'active', 'archived'] as const;
const BADGES = ['', 'new', 'bestseller', 'limited', 'last_few'] as const;

export async function saveProduct(
  _previous: SaveState,
  formData: FormData,
): Promise<SaveState> {
  // Every action re-checks the session. A server action is a public
  // endpoint; it is not protected by the layout that rendered the form.
  const user = await getSessionUser();
  if (!user) return { error: 'Your session has expired. Sign in again.' };

  const handle = String(formData.get('handle') ?? '');
  if (!handle) return { error: 'Missing product.' };

  const rows = await db
    .select()
    .from(products)
    .where(eq(products.handle, handle))
    .limit(1);
  const product = rows[0];
  if (!product) return { error: 'That product no longer exists.' };

  /* ---- product fields ------------------------------------------- */

  const mayPublish = can(user, 'product:publish');
  const mayPrice = can(user, 'product:price');

  /* Staff keep whatever the owner set. The form hides these controls
   * for them, but a hidden control is not a check - the browser can
   * post anything, so the decision is made here. */
  const title = mayPublish
    ? String(formData.get('title') ?? '').trim()
    : product.title;
  if (title.length < 2) return { error: 'The title cannot be empty.' };

  const statusInput = String(formData.get('status') ?? '');
  const status =
    mayPublish && (STATUSES as readonly string[]).includes(statusInput)
      ? (statusInput as (typeof STATUSES)[number])
      : product.status;

  const badgeInput = String(formData.get('badge') ?? '');
  const badge =
    mayPublish && (BADGES as readonly string[]).includes(badgeInput)
      ? badgeInput || null
      : product.badge;

  const summary = mayPublish
    ? String(formData.get('summary') ?? '').trim().slice(0, 320)
    : (product.summary ?? '');
  const featured = mayPublish
    ? formData.get('featured') === 'on'
    : product.featured;

  /* ---- variants: price and stock --------------------------------- */

  const variants = await db
    .select()
    .from(productVariants)
    .where(eq(productVariants.productId, product.id));

  const priceUpdates: { id: number; pricePaise: number }[] = [];
  const stockUpdates: { variantId: number; stocked: number }[] = [];

  for (const variant of variants) {
    const rawPrice = mayPrice ? formData.get(`price_${variant.id}`) : null;
    if (typeof rawPrice === 'string' && rawPrice.trim() !== '') {
      const paise = rupeesToPaise(rawPrice);
      if (paise === null) {
        return { error: `"${rawPrice}" is not a valid price for ${variant.title}.` };
      }
      if (paise !== variant.pricePaise) {
        priceUpdates.push({ id: variant.id, pricePaise: paise });
      }
    }

    const rawStock = formData.get(`stock_${variant.id}`);
    if (typeof rawStock === 'string' && rawStock.trim() !== '') {
      if (!/^\d{1,6}$/.test(rawStock.trim())) {
        return { error: `"${rawStock}" is not a valid stock count for ${variant.title}.` };
      }
      stockUpdates.push({
        variantId: variant.id,
        stocked: Number(rawStock.trim()),
      });
    }
  }

  const now = new Date();

  try {
    for (const update of priceUpdates) {
      await db
        .update(productVariants)
        .set({ pricePaise: update.pricePaise, updatedAt: now })
        .where(eq(productVariants.id, update.id));
    }

    for (const update of stockUpdates) {
      /* Only stocked_quantity is written. reserved_quantity belongs to
       * orders in progress and must never be overwritten by hand. */
      const items = await db
        .select({ id: inventoryItems.id })
        .from(inventoryItems)
        .where(eq(inventoryItems.variantId, update.variantId))
        .limit(1);
      const item = items[0];
      if (!item) continue;

      await db
        .update(inventoryLevels)
        .set({ stockedQuantity: update.stocked, updatedAt: now })
        .where(eq(inventoryLevels.inventoryItemId, item.id));
    }

    /* Keep the denormalised price range on the product in step, since
     * the shop grid filters and sorts on it. */
    const fresh = await db
      .select({ pricePaise: productVariants.pricePaise })
      .from(productVariants)
      .where(eq(productVariants.productId, product.id));
    const prices = fresh.map((row) => row.pricePaise);

    await db
      .update(products)
      .set({
        title,
        summary,
        status,
        badge: badge as typeof product.badge,
        featured,
        minPricePaise: prices.length ? Math.min(...prices) : product.minPricePaise,
        maxPricePaise: prices.length ? Math.max(...prices) : product.maxPricePaise,
        updatedAt: now,
      })
      .where(eq(products.id, product.id));

    await db.insert(auditLog).values({
      actorId: user.id,
      actorEmail: user.email,
      action: 'product_updated',
      entityType: 'product',
      entityId: String(product.id),
      diff: {
        handle,
        prices: priceUpdates.length,
        stock: stockUpdates.length,
        status,
        featured,
      },
      createdAt: now,
    });
  } catch (error) {
    console.error('[admin] saveProduct failed', error);
    return { error: 'Could not save that. Please try again.' };
  }

  /* Push the change to the public site straight away rather than
   * leaving it for the five-minute refresh. */
  revalidatePath(`/product/${handle}`);
  revalidatePath('/shop');
  revalidatePath('/');
  if (product.categoryId) revalidatePath('/collections/[slug]', 'page');
  revalidatePath('/admin/products');
  revalidatePath(`/admin/products/${handle}`);

  return { ok: true, savedAt: new Date().toISOString() };
}

/* ==================================================================
 *  Adding a piece
 *  ------------------------------------------------------------------
 *  This half is the form's: pull the fields out, say no in a sentence
 *  someone can act on, and hand a validated shape to
 *  src/lib/product-create.ts, which does the eight-table write in one
 *  transaction.
 *
 *  Every value is re-derived here rather than trusted as posted. The
 *  browser computes the handle and the style code so the fields fill
 *  in as you type, but a POST that never went near the form can carry
 *  anything, and this is the URL customers will see and the code that
 *  goes on an invoice.
 * ================================================================== */

export type CreateState = { error?: string };

/** Opening stock is capped at six digits, like the editor's field. */
const STOCK_PATTERN = /^\d{1,6}$/;

/** A style code: letters, digits and hyphens, e.g. YM-DR-119. */
const SKU_PATTERN = /^[A-Z0-9][A-Z0-9-]{1,59}$/;

/** HSN codes are 4, 6 or 8 digits. Apparel is usually 6101-6117. */
const HSN_PATTERN = /^\d{4}(\d{2})?(\d{2})?$/;

export async function createProduct(
  _previous: CreateState,
  formData: FormData,
): Promise<CreateState> {
  /* An action is a public endpoint. The form is only rendered for an
   * owner, but that is presentation - the decision is made here. */
  const user = await getSessionUser();
  if (!user) return { error: 'Your session has expired. Sign in again.' };
  if (!can(user, 'product:create')) {
    return { error: 'Only an owner can add a piece.' };
  }

  const text = (key: string, max: number) =>
    String(formData.get(key) ?? '')
      .trim()
      .slice(0, max);

  /* ---- the piece ------------------------------------------------- */

  const title = text('title', 200);
  if (title.length < 2) return { error: 'Give the piece a name.' };

  const handle = slugifyHandle(text('handle', 200) || title);
  if (handle.length < 2) {
    return { error: 'That name needs at least a couple of letters or digits.' };
  }

  const sku = text('sku', 60).toUpperCase();
  if (!SKU_PATTERN.test(sku)) {
    return {
      error: 'A style code looks like YM-DR-119: letters, digits and hyphens.',
    };
  }

  const hsnCode = text('hsnCode', 12);
  if (hsnCode && !HSN_PATTERN.test(hsnCode)) {
    return {
      error:
        'An HSN code is 4, 6 or 8 digits. Leave it blank if you do not have it yet.',
    };
  }

  const categoryId = Number(formData.get('categoryId'));
  if (!Number.isInteger(categoryId) || categoryId <= 0) {
    return { error: 'Choose a collection.' };
  }

  /* ---- money ----------------------------------------------------- */

  const pricePaise = rupeesToPaise(text('price', 12));
  if (pricePaise === null || pricePaise <= 0) {
    return { error: 'Give the piece a price in rupees.' };
  }

  const compareRaw = text('compareAtPrice', 12);
  const compareAtPricePaise = compareRaw ? rupeesToPaise(compareRaw) : null;
  if (compareRaw && compareAtPricePaise === null) {
    return { error: `"${compareRaw}" is not a valid was-price.` };
  }
  if (compareAtPricePaise !== null && compareAtPricePaise <= pricePaise) {
    return {
      error:
        'A was-price has to be higher than the price it is struck through for.',
    };
  }

  /* ---- sizes ----------------------------------------------------- */

  const chosen = new Set(formData.getAll('sizes').map(String).filter(isSizeName));
  /* Ordered by the canonical list rather than by what arrived, so the
   * size row on the product page reads XS, S, M - not whatever order
   * the checkboxes happened to post in. */
  const sizes = SIZES.filter((size) => chosen.has(size));
  if (sizes.length === 0) return { error: 'Choose at least one size.' };

  const stockRaw = text('openingStock', 6) || '0';
  if (!STOCK_PATTERN.test(stockRaw)) {
    return { error: `"${stockRaw}" is not a valid opening stock count.` };
  }

  /* ---- the rest -------------------------------------------------- */

  const statusInput = text('status', 20);
  const status = (STATUSES as readonly string[]).includes(statusInput)
    ? (statusInput as (typeof STATUSES)[number])
    : 'draft';

  const badgeInput = text('badge', 20);
  const badge = (BADGES as readonly string[]).includes(badgeInput)
    ? badgeInput || null
    : null;

  const madeToOrder = formData.get('madeToOrder') === 'on';
  const leadRaw = text('leadTimeDays', 4);

  const created = await createProductRecord(
    {
      title,
      handle,
      sku,
      categoryId,
      pricePaise,
      compareAtPricePaise,
      /* The GST rate is not passed: createProductRecord works it out
       * from the price, so the two cannot disagree. */
      hsnCode: hsnCode || null,
      sizes,
      openingStock: Number(stockRaw),
      status,
      badge: badge as 'new' | 'bestseller' | 'limited' | 'last_few' | null,
      featured: formData.get('featured') === 'on',
      madeToOrder,
      leadTimeDays:
        madeToOrder && /^\d{1,3}$/.test(leadRaw) && Number(leadRaw) > 0
          ? Number(leadRaw)
          : null,
      summary: text('summary', 320) || null,
      description: text('description', 4000) || null,
      colour: text('colour', 120) || null,
      fabric: text('fabric', 200) || null,
      modelNote: text('modelNote', 320) || null,
      details: toLines(String(formData.get('details') ?? '')),
      care: toLines(String(formData.get('care') ?? '')),
    },
    { id: user.id, email: user.email },
  );

  if (!created.ok) {
    switch (created.reason) {
      case 'handle_taken':
        return {
          error: `/product/${handle} already exists. Give this piece a different name, or edit the web address.`,
        };
      case 'sku_taken':
        return { error: `The style code ${sku} is already in use.` };
      case 'no_category':
        return { error: 'That collection no longer exists.' };
      case 'no_sizes':
        return { error: 'Choose at least one size.' };
      default:
        return {
          error: 'Could not add that piece. Nothing was saved. Please try again.',
        };
    }
  }

  revalidatePath('/admin/products');
  /* A draft is invisible to customers, but an owner may have set it
   * active straight away. */
  if (status === 'active') {
    revalidatePath('/shop');
    revalidatePath('/');
    revalidatePath('/collections/[slug]', 'page');
  }

  /* Straight to the editor, which is where photographs are added - the
   * piece has none yet, which is exactly why it defaults to a draft.
   * redirect() signals by throwing, so it is the last thing here. */
  redirect(`/admin/products/${handle}`);
}
