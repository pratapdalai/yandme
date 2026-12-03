import Link from 'next/link';
import { notFound } from 'next/navigation';
import { asc, eq, sql } from 'drizzle-orm';

import { db } from '@/db/client';
import {
  categories,
  inventoryItems,
  inventoryLevels,
  productImages,
  productVariants,
  products,
} from '@/db/schema';
import { getSessionUser } from '@/lib/admin-session';
import { can } from '@/lib/permissions';
import { MAX_UPLOAD_BYTES } from '@/lib/uploads';
import { ImageManager } from './ImageManager';
import { ProductEditor } from './ProductEditor';

export const metadata = { title: 'Edit product' };

export default async function AdminProductPage({
  params,
}: {
  params: Promise<{ handle: string }>;
}) {
  const { handle } = await params;
  const user = await getSessionUser();

  const rows = await db
    .select({ product: products, categoryLabel: categories.label })
    .from(products)
    .leftJoin(categories, eq(categories.id, products.categoryId))
    .where(eq(products.handle, handle))
    .limit(1);

  const row = rows[0];
  if (!row) notFound();

  const imageRows = await db
    .select()
    .from(productImages)
    .where(eq(productImages.productId, row.product.id))
    .orderBy(asc(productImages.position));

  const variants = await db
    .select({
      id: productVariants.id,
      title: productVariants.title,
      sku: productVariants.sku,
      pricePaise: productVariants.pricePaise,
      inventoryPolicy: productVariants.inventoryPolicy,
      stocked: sql<number>`COALESCE(${inventoryLevels.stockedQuantity}, 0)`,
      reserved: sql<number>`COALESCE(${inventoryLevels.reservedQuantity}, 0)`,
    })
    .from(productVariants)
    .leftJoin(inventoryItems, eq(inventoryItems.variantId, productVariants.id))
    .leftJoin(
      inventoryLevels,
      eq(inventoryLevels.inventoryItemId, inventoryItems.id),
    )
    .where(eq(productVariants.productId, row.product.id))
    .orderBy(asc(productVariants.position));

  return (
    <div className="max-w-3xl">
      <nav aria-label="Breadcrumb" className="mb-6">
        <Link href="/admin/products" className="eyebrow link-sweep text-stone">
          &larr; All products
        </Link>
      </nav>

      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h1 className="font-display text-[2rem]">{row.product.title}</h1>
        <Link
          href={`/product/${row.product.handle}`}
          target="_blank"
          rel="noopener noreferrer"
          className="eyebrow link-sweep text-stone"
        >
          View on site
        </Link>
      </div>
      <p className="mt-1 text-[0.8125rem] text-stone">
        {row.product.sku}
        {row.categoryLabel ? ` · ${row.categoryLabel}` : ''}
        {row.product.madeToOrder ? ' · made to order' : ''}
      </p>

      <ProductEditor
        mayPrice={can(user, 'product:price')}
        mayPublish={can(user, 'product:publish')}
        handle={row.product.handle}
        title={row.product.title}
        summary={row.product.summary ?? ''}
        status={row.product.status}
        badge={row.product.badge ?? ''}
        featured={row.product.featured}
        variants={variants.map((variant) => ({
          id: variant.id,
          title: variant.title,
          sku: variant.sku,
          pricePaise: variant.pricePaise,
          stocked: Number(variant.stocked ?? 0),
          reserved: Number(variant.reserved ?? 0),
          backorder: variant.inventoryPolicy === 'continue',
        }))}
      />

      <div className="mt-12 border-t border-line/70 pt-10">
        <ImageManager
          handle={row.product.handle}
          /* Passed down because src/lib/uploads.ts is server-only, and
           * a second copy of the number in the browser would drift. */
          maxBytes={MAX_UPLOAD_BYTES}
          images={imageRows.map((image) => ({
            id: image.id,
            path: image.path,
            alt: image.alt ?? '',
            position: image.position,
            // Seeded placeholders live in /public and are shared, so
            // they are only detached, never deleted from disk.
            isPlaceholder: !image.path.startsWith('/uploads/'),
          }))}
        />
      </div>
    </div>
  );
}
