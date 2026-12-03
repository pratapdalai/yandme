'use server';

import { revalidatePath } from 'next/cache';

import { ensureCart, getCart } from '@/lib/cart';
import {
  addVariantToCart,
  removeCartLine,
  setCartLineQuantity,
} from '@/lib/cart-mutations';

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

/** Add a variant to the cart, or bump its quantity if already there. */
export async function addToCart(
  _previous: CartActionState,
  formData: FormData,
): Promise<CartActionState> {
  /* The form's concerns, which are this file's: pull the fields out
   * and turn a refusal into a sentence someone can read. What may go
   * in a bag is decided in src/lib/cart-mutations.ts, so the app will
   * get the same answer through its own route rather than a second
   * copy of the rule. */
  const added = await addVariantToCart(
    Number(formData.get('variantId')),
    Number(formData.get('quantity') ?? 1),
    /* Resolved only if the variant turns out to be real - this is the
     * call that mints a cart and sets the cookie. */
    ensureCart,
  );

  if (!added.ok) {
    return {
      error:
        added.reason === 'invalid_variant'
          ? 'Please choose a size first.'
          : 'That piece is no longer available.',
    };
  }

  const variant = added.variant;

  revalidatePath('/cart');
  revalidatePath('/', 'layout');
  /* Read the bag back so the panel can show a real subtotal. One
   * extra query on an action that already did three, and it keeps
   * the number the customer sees the same number the bag page will
   * show them a moment later. */
  const cart = await getCart();
  const line = cart.lines.find((l) => l.variantId === variant.id);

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
    added: `${variant.productName} (${variant.size})`,
    addedAt: Date.now(),
    item: {
      name: variant.productName,
      size: variant.size,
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
  if (!Number.isInteger(itemId) || itemId <= 0) return;

  /* Unlike an add, this needs the cart before it can scope the write -
   * and someone changing a quantity already has one. */
  await setCartLineQuantity(
    await ensureCart(),
    itemId,
    Number(formData.get('quantity')),
  );

  revalidatePath('/cart');
  revalidatePath('/', 'layout');
}

export async function removeCartItem(formData: FormData): Promise<void> {
  const itemId = Number(formData.get('itemId'));
  if (!Number.isInteger(itemId) || itemId <= 0) return;

  await removeCartLine(await ensureCart(), itemId);

  revalidatePath('/cart');
  revalidatePath('/', 'layout');
}
