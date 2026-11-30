/* ==================================================================
 *  Seed the catalogue from src/data/products.ts
 *  ------------------------------------------------------------------
 *    npm run db:seed
 *
 *  Loads the hand-written catalogue into the database once. After this
 *  the database is the source of truth and products.ts is only a
 *  historical record - edit products in the admin area instead.
 *
 *  Safe to re-run: each product is matched by its handle, and its
 *  options, variants and images are rebuilt from the file. That means
 *  re-running DISCARDS admin edits to those products, so do not run it
 *  against production once you have started editing there.
 * ================================================================== */

import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/mysql2';
import mysql from 'mysql2/promise';

import { categories as sourceCategories, products as sourceProducts } from '../src/data/products.ts';

// Imported file by file rather than through src/db/schema/index.ts: Node's
// ESM resolver needs explicit extensions, and the barrel is written for
// the bundler, which does not.
import * as operationsSchema from '../src/db/schema/operations.ts';
import * as catalogueSchema from '../src/db/schema/catalogue.ts';

const schema = { ...operationsSchema, ...catalogueSchema };

const {
  categories,
  inventoryItems,
  inventoryLevels,
  productImages,
  productOptions,
  productOptionValues,
  productVariants,
  products,
  stockLocations,
  variantOptionValues,
} = schema;

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
void ROOT;

/* ---- mappings ---------------------------------------------------- */

const BADGE: Record<string, 'new' | 'bestseller' | 'limited' | 'last_few'> = {
  New: 'new',
  Bestseller: 'bestseller',
  Limited: 'limited',
  'Last few': 'last_few',
};

/** Indian apparel GST: 5% below ₹1,000, 12% at or above. Confirm with your accountant. */
const taxRateBpFor = (rupees: number) => (rupees < 1000 ? 500 : 1200);

/** Placeholder opening stock. Set real counts in the admin area. */
const OPENING_STOCK = 5;

const variantSku = (productSku: string, size: string) =>
  `${productSku}-${size.replace(/\s+/g, '').toUpperCase()}`;

/* ---- connect ----------------------------------------------------- */

const url = process.env.DATABASE_URL;
if (!url) {
  console.error('DATABASE_URL is not set.');
  process.exit(1);
}

const parsed = new URL(url);
const connection = await mysql.createConnection({
  host: parsed.hostname,
  port: parsed.port ? Number(parsed.port) : 3306,
  user: decodeURIComponent(parsed.username),
  password: decodeURIComponent(parsed.password),
  database: parsed.pathname.replace(/^\//, ''),
  timezone: 'Z',
});

const db = drizzle(connection, { schema, mode: 'default' });

const now = new Date();
let productCount = 0;
let variantCount = 0;
let imageCount = 0;

try {
  /* ---- stock location ------------------------------------------- */

  await db
    .insert(stockLocations)
    .values({ id: 1, name: 'Studio', isDefault: true })
    .onDuplicateKeyUpdate({ set: { name: 'Studio', isDefault: true } });
  const locationId = 1;

  /* ---- categories ------------------------------------------------ */

  const categoryIdBySlug = new Map<string, number>();

  for (const [index, category] of sourceCategories.entries()) {
    await db
      .insert(categories)
      .values({
        slug: category.id,
        label: category.label,
        title: category.title,
        blurb: category.blurb,
        imagePath: category.image,
        position: index,
        createdAt: now,
        updatedAt: now,
      })
      .onDuplicateKeyUpdate({
        set: {
          label: category.label,
          title: category.title,
          blurb: category.blurb,
          imagePath: category.image,
          position: index,
          updatedAt: now,
        },
      });

    const [row] = await db
      .select({ id: categories.id })
      .from(categories)
      .where(eq(categories.slug, category.id));
    if (row) categoryIdBySlug.set(category.id, row.id);
  }

  console.log(`categories: ${categoryIdBySlug.size}`);

  /* ---- products -------------------------------------------------- */

  for (const [index, source] of sourceProducts.entries()) {
    const pricePaise = source.price * 100;
    const comparePaise = source.compareAtPrice
      ? source.compareAtPrice * 100
      : null;

    await db
      .insert(products)
      .values({
        handle: source.slug,
        sku: source.sku,
        title: source.name,
        summary: source.summary,
        description: source.description,
        categoryId: categoryIdBySlug.get(source.category) ?? null,
        status: 'active',
        colour: source.colour,
        fabric: source.fabric,
        // hsnCode is deliberately left null - see the warning printed at the end.
        taxRateBp: taxRateBpFor(source.price),
        taxesIncluded: true,
        minPricePaise: pricePaise,
        maxPricePaise: pricePaise,
        madeToOrder: source.madeToOrder ?? false,
        details: source.details,
        care: source.care,
        modelNote: source.modelNote ?? null,
        badge: source.badge ? BADGE[source.badge] : null,
        featured: source.featured ?? false,
        position: index,
        publishedAt: now,
        createdAt: now,
        updatedAt: now,
      })
      .onDuplicateKeyUpdate({
        set: {
          sku: source.sku,
          title: source.name,
          summary: source.summary,
          description: source.description,
          categoryId: categoryIdBySlug.get(source.category) ?? null,
          status: 'active',
          colour: source.colour,
          fabric: source.fabric,
          taxRateBp: taxRateBpFor(source.price),
          minPricePaise: pricePaise,
          maxPricePaise: pricePaise,
          madeToOrder: source.madeToOrder ?? false,
          details: source.details,
          care: source.care,
          modelNote: source.modelNote ?? null,
          badge: source.badge ? BADGE[source.badge] : null,
          featured: source.featured ?? false,
          position: index,
          updatedAt: now,
        },
      });

    const [productRow] = await db
      .select({ id: products.id })
      .from(products)
      .where(eq(products.handle, source.slug));
    if (!productRow) throw new Error(`could not read back ${source.slug}`);
    const productId = productRow.id;
    productCount += 1;

    /* Rebuild children. Cascades clear option values, the variant join
     * rows and the inventory rows underneath. */
    await db.delete(productOptions).where(eq(productOptions.productId, productId));
    await db.delete(productVariants).where(eq(productVariants.productId, productId));
    await db.delete(productImages).where(eq(productImages.productId, productId));

    /* One option today: Size. */
    const [optionInsert] = await db
      .insert(productOptions)
      .values({ productId, name: 'Size', position: 0 });
    const optionId = optionInsert.insertId;

    const optionValueIdByValue = new Map<string, number>();
    for (const [i, size] of source.sizes.entries()) {
      const [valueInsert] = await db
        .insert(productOptionValues)
        .values({ optionId, value: size, position: i });
      optionValueIdByValue.set(size, valueInsert.insertId);
    }

    /* A variant per size. */
    for (const [i, size] of source.sizes.entries()) {
      const [variantInsert] = await db.insert(productVariants).values({
        productId,
        title: size,
        sku: variantSku(source.sku, size),
        position: i,
        pricePaise,
        compareAtPricePaise: comparePaise,
        // A made-to-order piece can still be ordered with nothing on the shelf.
        inventoryPolicy: source.madeToOrder ? 'continue' : 'deny',
        taxable: true,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      });
      const variantId = variantInsert.insertId;
      variantCount += 1;

      const optionValueId = optionValueIdByValue.get(size);
      if (optionValueId) {
        await db.insert(variantOptionValues).values({ variantId, optionValueId });
      }

      const [itemInsert] = await db.insert(inventoryItems).values({
        variantId,
        sku: variantSku(source.sku, size),
        requiresShipping: true,
      });

      await db.insert(inventoryLevels).values({
        inventoryItemId: itemInsert.insertId,
        locationId,
        stockedQuantity: source.inStock ? OPENING_STOCK : 0,
        reservedQuantity: 0,
        incomingQuantity: 0,
        updatedAt: now,
      });
    }

    /* Images. The generated placeholders are 1200x1600. */
    for (const [i, image] of source.images.entries()) {
      await db.insert(productImages).values({
        productId,
        path: image.src,
        alt: image.alt,
        position: i,
        width: 1200,
        height: 1600,
      });
      imageCount += 1;
    }
  }

  console.log(
    `products: ${productCount}, variants: ${variantCount}, images: ${imageCount}`,
  );
  console.log('\nSeed complete.');
  console.log(
    '\nTwo things still need a human:\n' +
      '  1. HSN codes are not set. They are required on a GST invoice -\n' +
      '     ask your accountant for the right code per product type.\n' +
      `  2. Stock is a placeholder ${OPENING_STOCK} per size (0 where the piece\n` +
      '     was marked sold out). Set real counts before taking orders.',
  );
} catch (error) {
  console.error('Seed failed:', error);
  process.exitCode = 1;
} finally {
  await connection.end();
}
