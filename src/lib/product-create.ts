import 'server-only';

import { eq, sql } from 'drizzle-orm';

import { db } from '@/db/client';
import {
  auditLog,
  categories,
  inventoryItems,
  inventoryLevels,
  productOptionValues,
  productOptions,
  productVariants,
  products,
  stockLocations,
  variantOptionValues,
} from '@/db/schema';
import { taxRateBpFor, variantSku } from '@/lib/product-authoring';

/* ==================================================================
 *  Creating a piece
 *  ------------------------------------------------------------------
 *  A product is not a row. It is a row in `products`, a Size option,
 *  an option value per size, a variant per size, a join row tying each
 *  variant to its size, an inventory item per variant and a stock
 *  level per item - eight tables, and the piece only works if every
 *  one of them landed. A half-written product appears in the shop
 *  with no size anybody can buy.
 *
 *  So this is one transaction, and it lives here rather than inside
 *  the server action for the same reason the cart writes do: an
 *  action needs a cookie to identify its caller, which means it can
 *  only ever be exercised through a browser. This can be called by a
 *  test, by a script, and later by whatever else needs to put a piece
 *  in the catalogue.
 *
 *  It follows scripts/seed.mts deliberately and exactly - that is
 *  what built the pieces already in the catalogue, and a second
 *  recipe would drift from the first. Change the shape of a product
 *  and you change both.
 *
 *  WHAT THIS DOES NOT DO: decide whether the caller is allowed. The
 *  action above it re-reads the session and checks `product:create`.
 *  Nothing here looks at who is asking beyond writing their name into
 *  the audit log.
 * ================================================================== */

export type NewProductInput = {
  title: string;
  /** Already slugified by the caller. */
  handle: string;
  sku: string;
  categoryId: number;
  pricePaise: number;
  compareAtPricePaise: number | null;
  /* No taxRateBp. It is worked out from the price below rather than
   * accepted here, because the two have to agree and a caller that
   * changed one and forgot the other would write a rate contradicting
   * its own price - onto a column that is snapshotted into order lines
   * and printed on an invoice that must keep saying the same thing
   * forever. Deriving it is the only way the two cannot drift. */
  hsnCode: string | null;
  /** At least one, in display order. */
  sizes: readonly string[];
  openingStock: number;
  status: 'draft' | 'active' | 'archived';
  badge: 'new' | 'bestseller' | 'limited' | 'last_few' | null;
  featured: boolean;
  madeToOrder: boolean;
  leadTimeDays: number | null;
  summary: string | null;
  description: string | null;
  colour: string | null;
  fabric: string | null;
  modelNote: string | null;
  details: string[];
  care: string[];
};

export type CreateResult =
  | { ok: true; productId: number; handle: string; variants: number }
  | {
      ok: false;
      reason: 'no_sizes' | 'no_category' | 'handle_taken' | 'sku_taken' | 'failed';
    };

/** Whoever is to be recorded in the audit log, or null in a script. */
export type Actor = { id: number; email: string } | null;

export async function createProductRecord(
  input: NewProductInput,
  actor: Actor,
): Promise<CreateResult> {
  if (input.sizes.length === 0) return { ok: false, reason: 'no_sizes' };

  const categoryRows = await db
    .select({ id: categories.id, slug: categories.slug })
    .from(categories)
    .where(eq(categories.id, input.categoryId))
    .limit(1);
  const category = categoryRows[0];
  if (!category) return { ok: false, reason: 'no_category' };

  /* Checked before the insert so the caller can say a sentence rather
   * than surface a constraint violation. The unique indexes remain the
   * real guard - two people adding a piece in the same second would
   * both get past this - which is what the catch at the bottom is for.
   *
   * Soft-deleted rows keep their handle, so nothing filters on
   * deletedAt here: the name genuinely is taken. */
  const handleClash = await db
    .select({ id: products.id })
    .from(products)
    .where(eq(products.handle, input.handle))
    .limit(1);
  if (handleClash[0]) return { ok: false, reason: 'handle_taken' };

  const skuClash = await db
    .select({ id: products.id })
    .from(products)
    .where(eq(products.sku, input.sku))
    .limit(1);
  if (skuClash[0]) return { ok: false, reason: 'sku_taken' };

  const now = new Date();
  let productId = 0;

  try {
    await db.transaction(async (tx) => {
      /* Stock has to live somewhere. db:seed creates "Studio"; this
       * re-creates it when the table is empty rather than failing, so
       * a database that was migrated but never seeded still works. */
      const locations = await tx
        .select({ id: stockLocations.id })
        .from(stockLocations)
        .where(eq(stockLocations.isDefault, true))
        .limit(1);

      let locationId = locations[0]?.id;
      if (!locationId) {
        const [created] = await tx
          .insert(stockLocations)
          .values({ name: 'Studio', isDefault: true });
        locationId = created.insertId;
      }

      const [placed] = await tx
        .select({
          next: sql<number>`COALESCE(MAX(${products.position}), -1) + 1`,
        })
        .from(products);

      const [inserted] = await tx.insert(products).values({
        handle: input.handle,
        sku: input.sku,
        title: input.title,
        summary: input.summary,
        description: input.description,
        categoryId: category.id,
        status: input.status,
        colour: input.colour,
        fabric: input.fabric,
        hsnCode: input.hsnCode,
        taxRateBp: taxRateBpFor(input.pricePaise),
        taxesIncluded: true,
        /* One price across the sizes to begin with. The editor moves
         * them apart afterwards and recomputes this range. */
        minPricePaise: input.pricePaise,
        maxPricePaise: input.pricePaise,
        madeToOrder: input.madeToOrder,
        leadTimeDays: input.leadTimeDays,
        details: input.details.length ? input.details : null,
        care: input.care.length ? input.care : null,
        modelNote: input.modelNote,
        badge: input.badge,
        featured: input.featured,
        position: Number(placed?.next ?? 0),
        /* Only a piece that is actually on sale has been published. */
        publishedAt: input.status === 'active' ? now : null,
        createdAt: now,
        updatedAt: now,
      });
      productId = inserted.insertId;

      const [option] = await tx
        .insert(productOptions)
        .values({ productId, name: 'Size', position: 0 });

      for (const [index, size] of input.sizes.entries()) {
        const [value] = await tx.insert(productOptionValues).values({
          optionId: option.insertId,
          value: size,
          position: index,
        });

        const code = variantSku(input.sku, size);

        const [variant] = await tx.insert(productVariants).values({
          productId,
          title: size,
          sku: code,
          position: index,
          pricePaise: input.pricePaise,
          compareAtPricePaise: input.compareAtPricePaise,
          /* A made-to-order piece can still be bought with an empty
           * shelf; anything else stops at zero. */
          inventoryPolicy: input.madeToOrder ? 'continue' : 'deny',
          taxable: true,
          isActive: true,
          createdAt: now,
          updatedAt: now,
        });

        await tx.insert(variantOptionValues).values({
          variantId: variant.insertId,
          optionValueId: value.insertId,
        });

        const [item] = await tx.insert(inventoryItems).values({
          variantId: variant.insertId,
          sku: code,
          requiresShipping: true,
        });

        await tx.insert(inventoryLevels).values({
          inventoryItemId: item.insertId,
          locationId,
          stockedQuantity: input.openingStock,
          reservedQuantity: 0,
          incomingQuantity: 0,
          updatedAt: now,
        });
      }

      if (actor) {
        await tx.insert(auditLog).values({
          actorId: actor.id,
          actorEmail: actor.email,
          action: 'product_created',
          entityType: 'product',
          entityId: String(productId),
          diff: {
            handle: input.handle,
            sku: input.sku,
            category: category.slug,
            sizes: input.sizes.length,
            pricePaise: input.pricePaise,
            status: input.status,
          },
          createdAt: now,
        });
      }
    });
  } catch (error) {
    console.error('[catalogue] createProductRecord failed', error);
    const message = error instanceof Error ? error.message : '';
    /* The unique indexes catching what the checks above could not. */
    if (message.includes('ER_DUP_ENTRY') || message.includes('Duplicate entry')) {
      return {
        ok: false,
        reason: message.includes(input.sku) ? 'sku_taken' : 'handle_taken',
      };
    }
    return { ok: false, reason: 'failed' };
  }

  return {
    ok: true,
    productId,
    handle: input.handle,
    variants: input.sizes.length,
  };
}
