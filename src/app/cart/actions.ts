'use server';

import { and, eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';

import { db } from '@/db/client';
import { cartItems, productVariants, products } from '@/db/schema';
import { ensureCart, getCart } from '@/lib/cart';

/**
 * What the add-to-bag action hands back.
 *
 * `added` was a sentence for a status line. The mini bag needs the
 * parts rather than the sentence - the piece, its size, what it
 * cost and what the bag now holds - so the panel can be filled from
 * the action that just ran instead of fetching the cart again. No
 * new endpoint, and nothing on the client that has to be kept in
 * step with the server.
 */
export type CartActionState = {
  error?: string;
  added?: string;
  /** Bumped on every successful add, so the panel knows to reopen
   *  even when the same piece is added twice. */
  addedAt?: number;
  item?: {
    name: string;
    size: string;
    pricePaise: number;
    image: string | null;
  };
  itemCount?: number;
  subtotalPaise?: number;
};

const MAX_PER_LINE = 10;

/** Add a variant to the cart, or bump its quantity if already there. */
export async function addToCart(
  _previous: CartActionState,
  formData: FormData,
): Promise<CartActionState> {
  const variantId = Number(formData.get('variantId'));
  const quantity = Math.max(
    1,
    Math.min(MAX_PER_LINE, Number(formData.get('quantity') ?? 1)),
  );

  if (!Number.isInteger(variantId) || variantId <= 0) {
    return { error: 'Please choose a size first.' };
  }

  /* The price comes from the database, never from the form. A hidden
   * input is a suggestion from the browser, not a fact. */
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
    return { error: 'That piece is no longer available.' };
  }

  const cartId = await ensureCart();

  const existing = await db
    .select({ id: cartItems.id, quantity: cartItems.quantity })
    .from(cartItems)
    .where(and(eq(cartItems.cartId, cartId), eq(cartItems.variantId, variantId)))
    .limit(1);

  if (existing[0]) {
    await db
      .update(cartItems)
      .set({
        quantity: Math.min(MAX_PER_LINE, existing[0].quantity + quantity),
        updatedAt: new Date(),
      })
      .where(eq(cartItems.id, existing[0].id));
  } else {
    await db.insert(cartItems).values({
      cartId,
      variantId,
      quantity,
      unitPricePaise: variant.pricePaise,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }

  revalidatePath('/cart');
  revalidatePath('/', 'layout');
  /* Read the bag back so the panel can show a real subtotal. One
   * extra query on an action that already did three, and it keeps
   * the number the customer sees the same number the bag page will
   * show them a moment later. */
  const cart = await getCart();
  const line = cart.lines.find((l) => l.variantId === variantId);

  return {
    added: `${variant.productName} (${variant.title})`,
    addedAt: Date.now(),
    item: {
      name: variant.productName,
      size: variant.title,
      pricePaise: variant.pricePaise,
      image: line?.image ?? null,
    },
    itemCount: cart.totals.itemCount,
    subtotalPaise: cart.totals.subtotalPaise,
  };
}

/** Change a line's quantity, or remove it when set to zero. */
export async function updateCartItem(formData: FormData): Promise<void> {
  const itemId = Number(formData.get('itemId'));
  const quantity = Number(formData.get('quantity'));
  if (!Number.isInteger(itemId) || itemId <= 0) return;

  const cartId = await ensureCart();

  if (!Number.isInteger(quantity) || quantity <= 0) {
    await db
      .delete(cartItems)
      .where(and(eq(cartItems.id, itemId), eq(cartItems.cartId, cartId)));
  } else {
    await db
      .update(cartItems)
      .set({
        quantity: Math.min(MAX_PER_LINE, quantity),
        updatedAt: new Date(),
      })
      /* Scoped to this cart. An item id belonging to someone else's
       * cart must not be editable by guessing the number. */
      .where(and(eq(cartItems.id, itemId), eq(cartItems.cartId, cartId)));
  }

  revalidatePath('/cart');
  revalidatePath('/', 'layout');
}

export async function removeCartItem(formData: FormData): Promise<void> {
  const itemId = Number(formData.get('itemId'));
  if (!Number.isInteger(itemId) || itemId <= 0) return;

  const cartId = await ensureCart();
  await db
    .delete(cartItems)
    .where(and(eq(cartItems.id, itemId), eq(cartItems.cartId, cartId)));

  revalidatePath('/cart');
  revalidatePath('/', 'layout');
}
