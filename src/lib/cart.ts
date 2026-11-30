import 'server-only';

import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { and, asc, eq, inArray, isNull, sql } from 'drizzle-orm';

import { db } from '@/db/client';
import {
  cartItems,
  carts,
  inventoryItems,
  inventoryLevels,
  productImages,
  productVariants,
  products,
} from '@/db/schema';
import { site } from '@/config/site';
import { buildTaxLines, isIntraState, type TaxLineInput } from '@/lib/tax';

export const CART_COOKIE = 'yandme_cart';
const CART_DAYS = 30;

export type CartLine = {
  id: number;
  variantId: number;
  quantity: number;
  /** What the customer sees now, not what was captured on add. */
  unitPricePaise: number;
  /** What it cost when it went in, so a change can be pointed out. */
  capturedPricePaise: number;
  lineTotalPaise: number;
  available: number;
  /** Clamped to what is actually in stock. */
  maxQuantity: number;
  name: string;
  slug: string;
  sku: string;
  size: string;
  colour: string;
  image: string | null;
  taxRateBp: number;
  hsnCode: string | null;
  madeToOrder: boolean;
};

export type CartTotals = {
  itemCount: number;
  subtotalPaise: number;
  shippingPaise: number;
  taxTotalPaise: number;
  taxLines: TaxLineInput[];
  totalPaise: number;
  freeShippingShortfallPaise: number;
};

export type CartView = {
  id: number | null;
  lines: CartLine[];
  totals: CartTotals;
  /** Lines whose quantity had to be reduced, or that sold out entirely. */
  adjustments: string[];
};

const EMPTY_TOTALS: CartTotals = {
  itemCount: 0,
  subtotalPaise: 0,
  shippingPaise: 0,
  taxTotalPaise: 0,
  taxLines: [],
  totalPaise: 0,
  freeShippingShortfallPaise: site.commerce.freeShippingThresholdPaise,
};

export const EMPTY_CART: CartView = {
  id: null,
  lines: [],
  totals: EMPTY_TOTALS,
  adjustments: [],
};

/* ------------------------------------------------------------------ */
/*  Cookie                                                            */
/* ------------------------------------------------------------------ */

async function readToken(): Promise<string | null> {
  const store = await cookies();
  return store.get(CART_COOKIE)?.value ?? null;
}

/**
 * The cart for this visitor, creating one if needed.
 *
 * Only callable from a server action or route handler: setting a cookie
 * during a page render is not allowed.
 */
export async function ensureCart(): Promise<number> {
  const existing = await readToken();

  if (existing) {
    const rows = await db
      .select({ id: carts.id })
      .from(carts)
      .where(and(eq(carts.token, existing), isNull(carts.completedAt)))
      .limit(1);
    if (rows[0]) return rows[0].id;
  }

  const token = crypto.randomBytes(24).toString('base64url');
  const [inserted] = await db
    .insert(carts)
    .values({ token, createdAt: new Date(), updatedAt: new Date() });

  const store = await cookies();
  store.set(CART_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: new Date(Date.now() + CART_DAYS * 24 * 60 * 60 * 1000),
  });

  return inserted.insertId;
}

/* ------------------------------------------------------------------ */
/*  Reading                                                           */
/* ------------------------------------------------------------------ */

/** Load the cart for display. Never writes, so it is safe in a render. */
export async function getCart(shippingState?: string): Promise<CartView> {
  const token = await readToken();
  if (!token) return EMPTY_CART;

  const cartRows = await db
    .select({ id: carts.id })
    .from(carts)
    .where(and(eq(carts.token, token), isNull(carts.completedAt)))
    .limit(1);

  const cart = cartRows[0];
  if (!cart) return EMPTY_CART;

  const rows = await db
    .select({
      id: cartItems.id,
      variantId: cartItems.variantId,
      quantity: cartItems.quantity,
      capturedPricePaise: cartItems.unitPricePaise,
      pricePaise: productVariants.pricePaise,
      size: productVariants.title,
      sku: productVariants.sku,
      inventoryPolicy: productVariants.inventoryPolicy,
      variantActive: productVariants.isActive,
      productId: products.id,
      name: products.title,
      slug: products.handle,
      colour: products.colour,
      status: products.status,
      taxRateBp: products.taxRateBp,
      hsnCode: products.hsnCode,
      madeToOrder: products.madeToOrder,
    })
    .from(cartItems)
    .innerJoin(productVariants, eq(productVariants.id, cartItems.variantId))
    .innerJoin(products, eq(products.id, productVariants.productId))
    .where(eq(cartItems.cartId, cart.id))
    .orderBy(asc(cartItems.id));

  if (rows.length === 0) {
    return { id: cart.id, lines: [], totals: EMPTY_TOTALS, adjustments: [] };
  }

  const variantIds = rows.map((row) => row.variantId);

  const [stockRows, imageRows] = await Promise.all([
    db
      .select({
        variantId: inventoryItems.variantId,
        onHand: sql<number>`COALESCE(SUM(${inventoryLevels.stockedQuantity} - ${inventoryLevels.reservedQuantity}), 0)`,
      })
      .from(inventoryItems)
      .leftJoin(
        inventoryLevels,
        eq(inventoryLevels.inventoryItemId, inventoryItems.id),
      )
      .where(inArray(inventoryItems.variantId, variantIds))
      .groupBy(inventoryItems.variantId),
    db
      .select({
        productId: productImages.productId,
        path: productImages.path,
        position: productImages.position,
      })
      .from(productImages)
      .where(
        inArray(
          productImages.productId,
          rows.map((row) => row.productId),
        ),
      )
      .orderBy(asc(productImages.position)),
  ]);

  const onHandBy = new Map(
    stockRows.map((row) => [row.variantId, Number(row.onHand ?? 0)]),
  );
  const imageBy = new Map<number, string>();
  for (const image of imageRows) {
    if (!imageBy.has(image.productId)) imageBy.set(image.productId, image.path);
  }

  const adjustments: string[] = [];
  const lines: CartLine[] = [];

  for (const row of rows) {
    const backorder = row.inventoryPolicy === 'continue';
    const available = backorder
      ? Number.POSITIVE_INFINITY
      : (onHandBy.get(row.variantId) ?? 0);

    const sellable = row.variantActive && row.status === 'active';

    if (!sellable || available <= 0) {
      adjustments.push(`${row.name} (${row.size}) is no longer available.`);
      continue;
    }

    const quantity = Math.min(row.quantity, available);
    if (quantity < row.quantity) {
      adjustments.push(
        `${row.name} (${row.size}): only ${quantity} left, so the quantity was reduced.`,
      );
    }

    lines.push({
      id: row.id,
      variantId: row.variantId,
      quantity,
      unitPricePaise: row.pricePaise,
      capturedPricePaise: row.capturedPricePaise,
      lineTotalPaise: row.pricePaise * quantity,
      available,
      maxQuantity: backorder ? 10 : Math.min(available, 10),
      name: row.name,
      slug: row.slug,
      sku: row.sku,
      size: row.size,
      colour: row.colour ?? '',
      image: imageBy.get(row.productId) ?? null,
      taxRateBp: row.taxRateBp,
      hsnCode: row.hsnCode,
      madeToOrder: row.madeToOrder,
    });
  }

  return {
    id: cart.id,
    lines,
    totals: calculateTotals(lines, shippingState),
    adjustments,
  };
}

/* ------------------------------------------------------------------ */
/*  Totals                                                            */
/* ------------------------------------------------------------------ */

/**
 * Totals, including GST.
 *
 * Prices are tax-inclusive, so the subtotal already contains the tax -
 * the tax lines describe what is inside it rather than adding to it.
 * Shipping is treated the same way.
 *
 * Tax is grouped by rate, because apparel sits at two different rates
 * depending on price and an invoice must show each separately.
 */
export function calculateTotals(
  lines: CartLine[],
  shippingState?: string,
): CartTotals {
  const subtotalPaise = lines.reduce((sum, line) => sum + line.lineTotalPaise, 0);
  const itemCount = lines.reduce((sum, line) => sum + line.quantity, 0);

  const { freeShippingThresholdPaise, shippingFlatPaise, sellerState } =
    site.commerce;

  const shippingPaise =
    itemCount === 0 || subtotalPaise >= freeShippingThresholdPaise
      ? 0
      : shippingFlatPaise;

  const freeShippingShortfallPaise = Math.max(
    0,
    freeShippingThresholdPaise - subtotalPaise,
  );

  // Without an address we cannot know the split, so assume intra-state;
  // checkout recalculates once the state is known.
  const intraState = shippingState
    ? isIntraState(shippingState, sellerState)
    : true;

  const byRate = new Map<number, number>();
  for (const line of lines) {
    byRate.set(
      line.taxRateBp,
      (byRate.get(line.taxRateBp) ?? 0) + line.lineTotalPaise,
    );
  }
  // Shipping follows the highest rate in the basket, which is the
  // conservative reading of the composite-supply rule.
  if (shippingPaise > 0 && byRate.size > 0) {
    const topRate = Math.max(...byRate.keys());
    byRate.set(topRate, (byRate.get(topRate) ?? 0) + shippingPaise);
  }

  const taxLines: TaxLineInput[] = [];
  for (const [rateBp, amountPaise] of [...byRate].sort((a, b) => a[0] - b[0])) {
    taxLines.push(...buildTaxLines({ amountPaise, rateBp, intraState }));
  }

  const taxTotalPaise = taxLines.reduce(
    (sum, line) => sum + line.amountPaise,
    0,
  );

  return {
    itemCount,
    subtotalPaise,
    shippingPaise,
    taxTotalPaise,
    taxLines,
    // Tax is already inside the prices, so it is NOT added again here.
    totalPaise: subtotalPaise + shippingPaise,
    freeShippingShortfallPaise,
  };
}

/** Just the badge number, for the header. */
export async function getCartCount(): Promise<number> {
  const token = await readToken();
  if (!token) return 0;

  const rows = await db
    .select({
      total: sql<number>`COALESCE(SUM(${cartItems.quantity}), 0)`,
    })
    .from(cartItems)
    .innerJoin(carts, eq(carts.id, cartItems.cartId))
    .where(and(eq(carts.token, token), isNull(carts.completedAt)));

  return Number(rows[0]?.total ?? 0);
}
