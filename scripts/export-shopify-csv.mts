/* ==================================================================
 *  Export the catalogue as a Shopify product import CSV
 *  ------------------------------------------------------------------
 *    npm run shopify:csv
 *
 *  Writes exports/shopify-products.csv, which you upload in the
 *  Shopify admin under Products -> Import. It creates all 18 products
 *  with a variant per size, prices, stock and image references, so you
 *  do not type any of it twice.
 *
 *  IMAGES: Shopify fetches images over HTTP from the URLs in the CSV -
 *  it cannot read files off your machine. So the image column points at
 *  https://yandm.in/images/..., which only works once this site is
 *  live at that domain. Deploy first, then import.
 *
 *  Override the base with an argument if the site is somewhere else:
 *    node scripts/export-shopify-csv.mts https://staging.yandm.in
 * ================================================================== */

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

import { categories, products } from '../src/data/products.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'exports', 'shopify-products.csv');

const IMAGE_BASE = (
  process.argv[2] ??
  process.env.NEXT_PUBLIC_SITE_URL ??
  'https://yandm.in'
).replace(/\/$/, '');

/** Opening stock per size. Matches the database seed. */
const OPENING_STOCK = 5;

const categoryLabel = new Map(categories.map((c) => [c.id, c.label]));

/* ---- CSV helpers ------------------------------------------------- */

function cell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return '';
  const text = String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

const row = (values: (string | number | boolean | null | undefined)[]) =>
  values.map(cell).join(',');

const escapeHtml = (text: string) =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

/** Shopify's "Body (HTML)" column. */
function bodyHtml(product: (typeof products)[number]): string {
  const parts = [`<p>${escapeHtml(product.description)}</p>`];

  if (product.details.length) {
    parts.push(
      '<h3>Details &amp; fit</h3><ul>' +
        product.details.map((d) => `<li>${escapeHtml(d)}</li>`).join('') +
        '</ul>',
    );
  }
  if (product.care.length) {
    parts.push(
      '<h3>Fabric &amp; care</h3><p>' +
        escapeHtml(product.fabric) +
        '</p><ul>' +
        product.care.map((c) => `<li>${escapeHtml(c)}</li>`).join('') +
        '</ul>',
    );
  }
  if (product.modelNote) {
    parts.push(`<p><em>${escapeHtml(product.modelNote)}</em></p>`);
  }
  return parts.join('');
}

function tagsFor(product: (typeof products)[number]): string {
  const tags = [categoryLabel.get(product.category) ?? product.category];
  if (product.badge) tags.push(product.badge);
  if (product.madeToOrder) tags.push('Made to order');
  if (product.colour) tags.push(product.colour);
  return tags.join(', ');
}

const variantSku = (sku: string, size: string) =>
  `${sku}-${size.replace(/\s+/g, '').toUpperCase()}`;

/* ---- Columns, in Shopify's expected order ------------------------ */

const HEADERS = [
  'Handle',
  'Title',
  'Body (HTML)',
  'Vendor',
  'Type',
  'Tags',
  'Published',
  'Option1 Name',
  'Option1 Value',
  'Variant SKU',
  'Variant Grams',
  'Variant Inventory Tracker',
  'Variant Inventory Qty',
  'Variant Inventory Policy',
  'Variant Fulfillment Service',
  'Variant Price',
  'Variant Compare At Price',
  'Variant Requires Shipping',
  'Variant Taxable',
  'Image Src',
  'Image Position',
  'Image Alt Text',
  'SEO Title',
  'SEO Description',
  'Status',
];

const lines: string[] = [row(HEADERS)];

let productRows = 0;
let variantRows = 0;
let imageRows = 0;

for (const product of products) {
  const type = categoryLabel.get(product.category) ?? '';

  product.sizes.forEach((size, index) => {
    const first = index === 0;
    // Shopify takes the product fields from the first row of each handle;
    // later rows carry only the handle and that variant's own columns.
    const image = first ? product.images[0] : undefined;

    lines.push(
      row([
        product.slug,
        first ? product.name : '',
        first ? bodyHtml(product) : '',
        'You & Me',
        first ? type : '',
        first ? tagsFor(product) : '',
        first ? 'TRUE' : '',
        'Size',
        size,
        variantSku(product.sku, size),
        0,
        'shopify',
        product.inStock ? OPENING_STOCK : 0,
        // A made-to-order piece can still be bought with nothing on the shelf.
        product.madeToOrder ? 'continue' : 'deny',
        'manual',
        product.price,
        product.compareAtPrice ?? '',
        'TRUE',
        'TRUE',
        image ? `${IMAGE_BASE}${image.src}` : '',
        image ? 1 : '',
        image ? image.alt : '',
        first ? `${product.name} — You & Me` : '',
        first ? product.summary : '',
        first ? 'active' : '',
      ]),
    );
    variantRows += 1;
  });

  // Remaining images get their own rows, keyed only by handle.
  product.images.slice(1).forEach((image, index) => {
    lines.push(
      row([
        product.slug,
        ...Array<string>(18).fill(''),
        `${IMAGE_BASE}${image.src}`,
        index + 2,
        image.alt,
        '',
        '',
        '',
      ]),
    );
    imageRows += 1;
  });

  productRows += 1;
}

fs.mkdirSync(path.dirname(OUT), { recursive: true });
// A BOM so Excel opens the rupee sign and the ampersand correctly.
fs.writeFileSync(OUT, '﻿' + lines.join('\r\n') + '\r\n', 'utf8');

console.log(`Wrote ${path.relative(ROOT, OUT)}`);
console.log(
  `  ${productRows} products, ${variantRows} variant rows, ${imageRows} extra image rows`,
);
console.log(`  images referenced from ${IMAGE_BASE}/images/...`);
console.log(
  '\nBefore importing:\n' +
    `  1. The site must be live at ${IMAGE_BASE} - Shopify fetches the\n` +
    '     images over HTTP and cannot read them off your machine.\n' +
    '  2. Prices are in rupees. Set the store currency to INR first.\n' +
    '  3. Stock is a placeholder. Correct it after import.\n' +
    '  4. Set GST rates in Settings -> Taxes, not in this file.',
);
