'use server';

import { and, eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';

import { db } from '@/db/client';
import { cartItems, productVariants, products } from '@/db/schema';
import { ensureCart } from '@/lib/cart';

export type CartActionState = { error?: string; added?: string };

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
  return { added: `${variant.productName} (${variant.title})` };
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
