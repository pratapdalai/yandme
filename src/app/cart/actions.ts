'use server';

import { and, eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';

import { db } from '@/db/client';
import { cartItems, productVariants, products } from '@/db/schema';
import { ensureCart, getCart } from '@/lib/cart';

/** One row of the bag, as the mini bag draws it. */
export type MiniBagLine = {
  id: number;
  name: string;
  size: string;
  quantity: number;
  /** Price times quantity, so a line of two reads correctly. */
  lineTotalPaise: number;
  image: string | null;
};

/**
 * What the add-to-bag action hands back.
 *
 * `added` was a sentence for a status line. The mini bag needs the
 * parts rather than the sentence - the piece, its size, what it
 * cost and what the bag now holds - so the panel can be filled from
 * the action that just ran instead of fetching the cart again. No
 * new endpoint, and nothing on the client that has to be kept in
 * step with the server.
 *
 * `lines` is the whole bag, which is new. The panel had the one piece
 * just added, and alongside it a count and a subtotal for everything
 * - so a second add produced a panel reading "2 pieces in your bag"
 * over a single piece, with a subtotal that did not match the one
 * price on screen. Everything here already comes out of one getCart()
 * call, so listing all of it costs nothing that was not already paid
 * for.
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
  /** The whole bag, the piece just added first. */
  lines?: MiniBagLine[];
  /** Which of `lines` this add touched, for the "Just added" label. */
  justAddedId?: number;
  itemCount?: number;
  subtotalPaise?: number;
  freeShippingShortfallPaise?: number;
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

  /* Newest first, and the piece just added first of all.
   *
   * getCart() orders by cart_items.id, which is insertion order, so
   * reversing it gives newest-first - except for the piece just
   * added when it was ALREADY in the bag and only had its quantity
   * bumped. That row keeps its old id, so it would sort wherever it
   * first went in, and the panel would open with "Just added" halfway
   * down a list. Hoisting it explicitly is the only way to be right
   * in both cases. */
  const rest = [...cart.lines].reverse().filter((l) => l.id !== line?.id);
  const ordered = line ? [line, ...rest] : rest;

  return {
    added: `${variant.productName} (${variant.title})`,
    addedAt: Date.now(),
    item: {
      name: variant.productName,
      size: variant.title,
      pricePaise: variant.pricePaise,
      image: line?.image ?? null,
    },
    lines: ordered.map((l) => ({
      id: l.id,
      name: l.name,
      size: l.size,
      quantity: l.quantity,
      lineTotalPaise: l.lineTotalPaise,
      image: l.image,
    })),
    justAddedId: line?.id,
    itemCount: cart.totals.itemCount,
    subtotalPaise: cart.totals.subtotalPaise,
    freeShippingShortfallPaise: cart.totals.freeShippingShortfallPaise,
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
