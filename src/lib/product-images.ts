import 'server-only';

import { eq, sql } from 'drizzle-orm';

import { db } from '@/db/client';
import { auditLog, productImages, products } from '@/db/schema';
import { storeImage } from '@/lib/uploads';

/* ==================================================================
 *  Attaching a photograph to a product
 *  ------------------------------------------------------------------
 *  Extracted from the admin server action so that /api/import/photo
 *  can do exactly the same thing rather than its own version of it.
 *  Two code paths that both decide where a photograph sits in the
 *  gallery is two chances to disagree, and the symptom of disagreeing
 *  is the wrong picture on the shop card - which is the bug this shop
 *  has already had once, from duplicate positions.
 *
 *  It also makes the behaviour testable. A server action needs a
 *  session cookie, so it can only ever be exercised through a browser;
 *  this takes the actor as an argument and so can be driven from a
 *  test, the same reason src/lib/product-create.ts exists.
 * ================================================================== */

/**
 * How many photographs one product may carry.
 *
 * Not a storage limit - it is what a customer will actually look
 * through before giving up, and what a product page can lay out
 * without becoming a scroll.
 */
export const MAX_PER_PRODUCT = 10;

export type ImageActor = {
  /** Null for an automated import; the column is nullable. */
  id: number | null;
  email: string | null;
  /** Written to the audit log so the two sources stay distinguishable. */
  action: 'images_uploaded' | 'images_imported';
};

export type AttachResult =
  | { ok: true; stored: number; positions: number[]; paths: string[] }
  | {
      ok: false;
      reason: 'no_product' | 'no_files' | 'too_many' | 'bad_image';
      message: string;
    };

/**
 * Store one or more files and attach them to a product.
 *
 * Positions APPEND: each new photograph goes to MAX(position) + 1, so
 * an upload never displaces the picture already acting as the shop
 * card. Pass `alts` to label each file; where it is short, or an entry
 * is empty, the product title is used - a worse alt than a real
 * description, but much better than none, which tells a blind customer
 * nothing at all.
 */
export async function attachProductImages(input: {
  handle: string;
  files: File[];
  alts?: (string | undefined)[];
  actor: ImageActor;
}): Promise<AttachResult> {
  const rows = await db
    .select({ id: products.id, title: products.title })
    .from(products)
    .where(eq(products.handle, input.handle))
    .limit(1);

  const product = rows[0];
  if (!product) {
    return {
      ok: false,
      reason: 'no_product',
      message: 'That product no longer exists.',
    };
  }

  const files = input.files.filter((file) => file.size > 0);
  if (files.length === 0) {
    return { ok: false, reason: 'no_files', message: 'Choose at least one image.' };
  }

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
      ok: false,
      reason: 'too_many',
      message: `A product can have ${MAX_PER_PRODUCT} images. This one has ${existing}.`,
    };
  }

  let position = Number(counts[0]?.top ?? -1) + 1;
  const positions: number[] = [];
  const paths: string[] = [];

  for (const [index, file] of files.entries()) {
    let image;
    try {
      image = await storeImage(file);
    } catch (error) {
      /* Whatever has been stored already stays stored and attached.
       * The alternative - unpicking earlier files because a later one
       * was corrupt - loses work the caller cannot see, and the caller
       * is told exactly how many landed. */
      console.error('[images] upload failed', error);
      return {
        ok: false,
        reason: 'bad_image',
        message:
          error instanceof Error
            ? error.message
            : 'That file could not be read as an image.',
      };
    }

    const alt = (input.alts?.[index] ?? '').trim().slice(0, 320);
    await db.insert(productImages).values({
      productId: product.id,
      path: image.url,
      alt: alt || product.title,
      position,
      width: image.width,
      height: image.height,
    });

    positions.push(position);
    paths.push(image.url);
    position += 1;
  }

  await db.insert(auditLog).values({
    actorId: input.actor.id,
    actorEmail: input.actor.email,
    action: input.actor.action,
    entityType: 'product',
    entityId: String(product.id),
    diff: { count: paths.length, paths },
    createdAt: new Date(),
  });

  return { ok: true, stored: paths.length, positions, paths };
}
