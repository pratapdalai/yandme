'use server';

import { eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';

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

export type SaveState = { ok?: boolean; error?: string; savedAt?: string };

const STATUSES = ['draft', 'active', 'archived'] as const;
const BADGES = ['', 'new', 'bestseller', 'limited', 'last_few'] as const;

/** Rupees typed by a person -> paise. Rejects anything that is not money. */
function rupeesToPaise(input: string): number | null {
  const cleaned = input.replace(/[,\s₹]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  return Math.round(Number(cleaned) * 100);
}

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
