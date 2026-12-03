'use server';

import { asc, eq, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';

import { db } from '@/db/client';
import { auditLog, productImages, products } from '@/db/schema';
import { getSessionUser } from '@/lib/admin-session';
import { can } from '@/lib/permissions';
import { deleteStoredImage, storeImage } from '@/lib/uploads';

export type ImageActionState = { error?: string; ok?: string };

const MAX_PER_PRODUCT = 10;

/** Upload one or more photographs and attach them to a product. */
export async function uploadProductImages(
  _previous: ImageActionState,
  formData: FormData,
): Promise<ImageActionState> {
  const user = await getSessionUser();
  if (!user) return { error: 'Your session has expired. Sign in again.' };
  if (!can(user, 'product:images')) {
    return { error: 'You do not have permission to change images.' };
  }

  const handle = String(formData.get('handle') ?? '');
  const label = String(formData.get('label') ?? '')
    .trim()
    .slice(0, 320);

  const rows = await db
    .select({ id: products.id, title: products.title })
    .from(products)
    .where(eq(products.handle, handle))
    .limit(1);
  const product = rows[0];
  if (!product) return { error: 'That product no longer exists.' };

  const files = formData
    .getAll('images')
    .filter((entry): entry is File => entry instanceof File && entry.size > 0);

  if (files.length === 0) return { error: 'Choose at least one image.' };

  const counts = await db
    .select({
      total: sql<number>`COUNT(*)`,
      top: sql<number>`COALESCE(MAX(${productImages.position}), -1)`,
    })
    .from(productImages)
    .where(eq(productImages.productId, product.id));

  const existing = Number(counts[0]?.total ?? 0);
  if (existing + files.length > MAX_PER_PRODUCT) {
    return {
      error: `A product can have ${MAX_PER_PRODUCT} images. This one has ${existing}.`,
    };
  }

  let position = Number(counts[0]?.top ?? -1) + 1;
  let stored = 0;

  for (const file of files) {
    try {
      const image = await storeImage(file);
      await db.insert(productImages).values({
        productId: product.id,
        path: image.url,
        /* The label is what a blind customer hears and what Google
         * reads. Falling back to the product name is better than an
         * empty alt, but a real description is better still. */
        alt: label || product.title,
        position,
        width: image.width,
        height: image.height,
      });
      position += 1;
      stored += 1;
    } catch (error) {
      console.error('[admin] image upload failed', error);
      return {
        error:
          error instanceof Error
            ? error.message
            : 'That file could not be read as an image.',
      };
    }
  }

  await db.insert(auditLog).values({
    actorId: user.id,
    actorEmail: user.email,
    action: 'images_uploaded',
    entityType: 'product',
    entityId: String(product.id),
    diff: { count: stored },
    createdAt: new Date(),
  });

  revalidatePath(`/admin/products/${handle}`);
  revalidatePath(`/product/${handle}`);
  revalidatePath('/shop');
  revalidatePath('/');

  return { ok: `${stored} image${stored === 1 ? '' : 's'} added.` };
}

/** Change an image's description. */
export async function updateProductImage(formData: FormData): Promise<void> {
  const user = await getSessionUser();
  if (!user || !can(user, 'product:images')) return;

  const handle = String(formData.get('handle') ?? '');
  const imageId = Number(formData.get('imageId'));
  const label = String(formData.get('label') ?? '')
    .trim()
    .slice(0, 320);

  if (!Number.isInteger(imageId)) return;

  /* Order is moved with the buttons below, not typed here. A position
   * is only written if one was actually sent: reading a missing field
   * as a number gives NaN, and the old code turned that into 0 - so
   * saving a description would silently promote that photograph to
   * the front of the shop grid. */
  const rawPosition = formData.get('position');
  const position =
    typeof rawPosition === 'string' && /^\d{1,4}$/.test(rawPosition)
      ? Number(rawPosition)
      : null;

  await db
    .update(productImages)
    .set({
      alt: label || null,
      ...(position !== null ? { position } : {}),
    })
    .where(eq(productImages.id, imageId));

  revalidatePath(`/admin/products/${handle}`);
  revalidatePath(`/product/${handle}`);
  revalidatePath('/shop');
}

/**
 * Move one photograph up or down the running order.
 *
 * The order is not decoration. The first photograph is the shop grid
 * card, the product page's opening image AND the picture that shows
 * when the page is shared; the second is what the card swaps to on
 * hover; the rest fill the gallery. So this is the control that
 * decides what a customer sees first, and it deserves better than a
 * number typed into a box - which allowed duplicates, gaps, and
 * renumbering everything by hand to insert one photograph.
 *
 * Every position is rewritten as 0..n-1 on each move. That also
 * repairs whatever the old free-text field left behind.
 */
export async function moveProductImage(formData: FormData): Promise<void> {
  const user = await getSessionUser();
  if (!user || !can(user, 'product:images')) return;

  const imageId = Number(formData.get('imageId'));
  const direction = String(formData.get('direction') ?? '');
  if (!Number.isInteger(imageId) || imageId <= 0) return;
  if (direction !== 'up' && direction !== 'down') return;

  /* The product is read from the image rather than taken from the
   * form, so a handle posted by hand cannot reorder another piece. */
  const owner = await db
    .select({ productId: productImages.productId })
    .from(productImages)
    .where(eq(productImages.id, imageId))
    .limit(1);
  const productId = owner[0]?.productId;
  if (!productId) return;

  const rows = await db
    .select({ id: productImages.id })
    .from(productImages)
    .where(eq(productImages.productId, productId))
    .orderBy(asc(productImages.position), asc(productImages.id));

  const index = rows.findIndex((row) => row.id === imageId);
  const target = direction === 'up' ? index - 1 : index + 1;
  if (index === -1 || target < 0 || target >= rows.length) return;

  const ordered = [...rows];
  const moved = ordered[index]!;
  ordered[index] = ordered[target]!;
  ordered[target] = moved;

  await db.transaction(async (tx) => {
    for (const [position, row] of ordered.entries()) {
      await tx
        .update(productImages)
        .set({ position })
        .where(eq(productImages.id, row.id));
    }
  });

  const handle = String(formData.get('handle') ?? '');
  revalidatePath(`/admin/products/${handle}`);
  revalidatePath(`/product/${handle}`);
  revalidatePath('/shop');
  revalidatePath('/');
}

/** Detach an image and remove the file it points at. */
export async function deleteProductImage(formData: FormData): Promise<void> {
  const user = await getSessionUser();
  if (!user || !can(user, 'product:images')) return;

  const handle = String(formData.get('handle') ?? '');
  const imageId = Number(formData.get('imageId'));
  if (!Number.isInteger(imageId)) return;

  const rows = await db
    .select({ id: productImages.id, path: productImages.path })
    .from(productImages)
    .where(eq(productImages.id, imageId))
    .limit(1);

  const image = rows[0];
  if (!image) return;

  await db.delete(productImages).where(eq(productImages.id, imageId));

  /* Only files we hold are removed. The seeded placeholders live in
   * /public and are shared, so deleting one would break other rows. */
  if (image.path.startsWith('/uploads/')) {
    await deleteStoredImage(image.path);
  }

  await db.insert(auditLog).values({
    actorId: user.id,
    actorEmail: user.email,
    action: 'image_deleted',
    entityType: 'product_image',
    entityId: String(imageId),
    createdAt: new Date(),
  });

  revalidatePath(`/admin/products/${handle}`);
  revalidatePath(`/product/${handle}`);
  revalidatePath('/shop');
}
