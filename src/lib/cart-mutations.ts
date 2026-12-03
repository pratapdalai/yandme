import 'server-only';

import { and, eq } from 'drizzle-orm';

import { db } from '@/db/client';
import { cartItems, productVariants, products } from '@/db/schema';

/* ==================================================================
 *  Changing what is in a bag
 *  ------------------------------------------------------------------
 *  The three writes - add, change quantity, remove - with nothing
 *  about HOW they were asked for.
 *
 *  They used to live inside the server actions in
 *  src/app/cart/actions.ts, tangled up with reading FormData, calling
 *  revalidatePath and building the shape the mini bag renders. That is
 *  fine while a browser is the only client. It stops being fine the
 *  moment a second one exists, because a server action is build-tied
 *  RPC that a native app cannot call - so the app would have needed
 *  its own copy of this, and two code paths holding stock is how a
 *  shop oversells the last size M.
 *
 *  So: the decision about what may go in a bag is here, once. The
 *  actions keep the web's own concerns - form parsing, cache
 *  revalidation, the panel's view model - and a future API route
 *  keeps its own. Neither owns the rule.
 *
 *  EVERY WRITE IS SCOPED BY cartId. That is not tidiness: an item id
 *  is a small integer, and without the scope anyone could edit or
 *  delete a line in someone else's bag by guessing one. The callers
 *  resolve whose cart it is - a cookie on the web, a keychain token in
 *  an app - and pass the id they resolved. This file never decides
 *  identity, which is exactly why it is safe to share.
 * ================================================================== */

/**
 * The ceiling on one line.
 *
 * A boutique selling one-off pieces has no reason to let someone put
 * eleven of the same dress in a bag, and an unbounded quantity field
 * is a way to reserve the whole stock of something for free.
 */
export const MAX_PER_LINE = 10;

export type AddToCartResult =
  | {
      ok: true;
      variant: { id: number; size: string; productName: string; pricePaise: number };
    }
  | { ok: false; reason: 'invalid_variant' | 'unavailable' };

/**
 * Add a variant, or bump its quantity if it is already in the bag.
 *
 * The price is read from the database and never accepted from the
 * caller. A quantity or a price arriving from a client is a suggestion
 * from the client, not a fact.
 *
 * `resolveCartId` is a function rather than a number on purpose, and
 * it is called only once the variant is known to be real. Minting a
 * cart is a write - it inserts a row and, on the web, sets a cookie -
 * and the original code was careful to do it after validation, so a
 * request naming a sold-out or nonexistent variant left nothing
 * behind. Taking a plain cartId would have quietly moved that write
 * earlier and littered the carts table with empty rows every time
 * someone tapped a size that had just gone.
 */
export async function addVariantToCart(
  variantId: number,
  quantity: number,
  resolveCartId: () => Promise<number>,
): Promise<AddToCartResult> {
  if (!Number.isInteger(variantId) || variantId <= 0) {
    return { ok: false, reason: 'invalid_variant' };
  }

  const wanted = Math.max(1, Math.min(MAX_PER_LINE, Math.trunc(quantity) || 1));

  const rows = await db
    .select({
      id: productVariants.id,
      pricePaise: productVariants.pricePaise,
      isActive: productVariants.isActive,
      title: productVariants.title,
      productName: products.title,
      status: products.status,
    })
    .from(productVariants)
    .innerJoin(products, eq(products.id, productVariants.productId))
    .where(eq(productVariants.id, variantId))
    .limit(1);

  const variant = rows[0];
  if (!variant || !variant.isActive || variant.status !== 'active') {
    return { ok: false, reason: 'unavailable' };
  }

  /* Only now, with a real variant in hand. */
  const cartId = await resolveCartId();

  const existing = await db
    .select({ id: cartItems.id, quantity: cartItems.quantity })
    .from(cartItems)
    .where(and(eq(cartItems.cartId, cartId), eq(cartItems.variantId, variantId)))
    .limit(1);

  if (existing[0]) {
    await db
      .update(cartItems)
      .set({
        quantity: Math.min(MAX_PER_LINE, existing[0].quantity + wanted),
        updatedAt: new Date(),
      })
      .where(eq(cartItems.id, existing[0].id));
  } else {
    await db.insert(cartItems).values({
      cartId,
      variantId,
      quantity: wanted,
      unitPricePaise: variant.pricePaise,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }

  return {
    ok: true,
    variant: {
      id: variant.id,
      size: variant.title,
      productName: variant.productName,
      pricePaise: variant.pricePaise,
    },
  };
}

/**
 * Set a line's quantity, or remove it when that quantity is zero.
 *
 * Zero meaning "remove" is the web's own convention - the bag page's
 * stepper counts down to it - and it is kept here so both clients
 * behave the same way rather than one of them leaving a line of zero
 * in the table.
 *
 * Returns false when nothing matched, which for a caller means the id
 * was wrong or belongs to another bag. The two are deliberately
 * indistinguishable from outside.
 */
export async function setCartLineQuantity(
  cartId: number,
  lineId: number,
  quantity: number,
): Promise<boolean> {
  if (!Number.isInteger(lineId) || lineId <= 0) return false;

  const scope = and(eq(cartItems.id, lineId), eq(cartItems.cartId, cartId));

  if (!Number.isInteger(quantity) || quantity <= 0) {
    const [result] = await db.delete(cartItems).where(scope);
    return result.affectedRows > 0;
  }

  const [result] = await db
    .update(cartItems)
    .set({
      quantity: Math.min(MAX_PER_LINE, quantity),
      updatedAt: new Date(),
    })
    .where(scope);

  return result.affectedRows > 0;
}

/** Take a line out of the bag. */
export async function removeCartLine(
  cartId: number,
  lineId: number,
): Promise<boolean> {
  if (!Number.isInteger(lineId) || lineId <= 0) return false;

  const [result] = await db
    .delete(cartItems)
    .where(and(eq(cartItems.id, lineId), eq(cartItems.cartId, cartId)));

  return result.affectedRows > 0;
}
