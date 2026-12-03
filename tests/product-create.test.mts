/**
 * Creating a piece, against the real database.
 *
 *   npm run test:db
 *
 * Adding a product writes to eight tables. The piece only works if
 * every one of them landed, and nothing in the admin would show you
 * otherwise - a product missing its inventory rows looks completely
 * normal in the list and is simply unbuyable. So the first half of
 * this checks that all eight really were written, and the second half
 * forces a failure partway through and checks that nothing at all
 * survived it.
 *
 * Everything it creates is prefixed ZTEST- and deleted in `finally`.
 */
import crypto from 'node:crypto';
import mysql from 'mysql2/promise';

import { createProductRecord, type NewProductInput } from '@/lib/product-create';

let failures = 0;
function expect(label: string, got: unknown, want: unknown) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failures += 1;
  console.log(
    `${ok ? 'PASS' : 'FAIL'}  ${label}${ok ? '' : `  got=${JSON.stringify(got)} want=${JSON.stringify(want)}`}`,
  );
}

const url = new URL(process.env.DATABASE_URL!);
const raw = await mysql.createConnection({
  host: url.hostname,
  port: Number(url.port || 3306),
  user: decodeURIComponent(url.username),
  password: decodeURIComponent(url.password),
  database: url.pathname.slice(1),
});

const [categoryRows] = await raw.query<mysql.RowDataPacket[]>(
  'SELECT id FROM categories ORDER BY position LIMIT 1',
);
const CATEGORY = Number(categoryRows[0]!.id);

/** A different tag per run, so a failed cleanup never blocks the next. */
const TAG = crypto.randomBytes(3).toString('hex').toUpperCase();

const base = (over: Partial<NewProductInput> = {}): NewProductInput => ({
  title: 'ZTest Piece',
  handle: `ztest-${TAG}-piece`,
  sku: `ZTEST-${TAG}-100`,
  categoryId: CATEGORY,
  pricePaise: 589_000,
  compareAtPricePaise: null,
  hsnCode: '6104',
  sizes: ['XS', 'S', 'M'],
  openingStock: 4,
  status: 'draft',
  badge: null,
  featured: false,
  madeToOrder: false,
  leadTimeDays: null,
  summary: 'A test piece',
  description: 'Created by tests/product-create.test.mts',
  colour: 'Ecru',
  fabric: 'Linen',
  modelNote: null,
  details: ['Unlined', 'Side pockets'],
  care: ['Dry clean only'],
  ...over,
});

const created: number[] = [];

const one = async <T extends mysql.RowDataPacket>(sql: string, args: unknown[]) => {
  const [rows] = await raw.query<T[]>(sql, args);
  return rows[0];
};

try {
  /* ---------------------------------------------------------------- */
  console.log('\nAll eight tables, or none of them');
  /* ---------------------------------------------------------------- */

  const result = await createProductRecord(base(), null);
  expect('the piece was created', result.ok, true);
  if (!result.ok) throw new Error(`creation failed: ${result.reason}`);
  created.push(result.productId);

  const id = result.productId;
  expect('three sizes reported', result.variants, 3);

  const product = await one<mysql.RowDataPacket>(
    'SELECT * FROM products WHERE id = ?',
    [id],
  );
  expect('1. the product row exists', Boolean(product), true);
  expect('   price in paise, not rupees', Number(product!.min_price_paise), 589_000);
  expect('   and the range starts level', Number(product!.max_price_paise), 589_000);
  expect('   GST was recorded at 12%', Number(product!.tax_rate_bp), 1200);
  expect('   tax is inclusive, as Indian retail is', Number(product!.taxes_included), 1);
  expect('   the HSN code is kept for the invoice', product!.hsn_code, '6104');
  expect('   it is a draft', product!.status, 'draft');
  /* A draft has never been published, and publishedAt is what the
   * sitemap and the structured data read. */
  expect('   so it has no published date', product!.published_at, null);
  expect(
    '   details stored as a list',
    typeof product!.details === 'string' ? JSON.parse(product!.details) : product!.details,
    ['Unlined', 'Side pockets'],
  );

  const options = await one<mysql.RowDataPacket>(
    'SELECT id, name, COUNT(*) AS n FROM product_options WHERE product_id = ?',
    [id],
  );
  expect('2. exactly one option', Number(options!.n), 1);
  expect('   and it is Size', options!.name, 'Size');

  const values = await one<mysql.RowDataPacket>(
    'SELECT COUNT(*) AS n FROM product_option_values WHERE option_id = ?',
    [options!.id],
  );
  expect('3. one option value per size', Number(values!.n), 3);

  const [variants] = await raw.query<mysql.RowDataPacket[]>(
    'SELECT id, title, sku, price_paise, inventory_policy, position FROM product_variants WHERE product_id = ? ORDER BY position',
    [id],
  );
  expect('4. one variant per size', variants.length, 3);
  /* Ordered by the canonical size list, not by whatever order the
   * checkboxes posted in. */
  expect(
    '   in size order',
    variants.map((v) => v.title),
    ['XS', 'S', 'M'],
  );
  expect(
    '   with codes matching db:seed',
    variants.map((v) => v.sku),
    [`ZTEST-${TAG}-100-XS`, `ZTEST-${TAG}-100-S`, `ZTEST-${TAG}-100-M`],
  );
  expect('   each carrying the price', Number(variants[0]!.price_paise), 589_000);
  expect(
    '   and refusing orders when empty',
    variants[0]!.inventory_policy,
    'deny',
  );

  const joins = await one<mysql.RowDataPacket>(
    `SELECT COUNT(*) AS n FROM variant_option_values vov
       JOIN product_variants v ON v.id = vov.variant_id
      WHERE v.product_id = ?`,
    [id],
  );
  expect('5. every variant tied to its size', Number(joins!.n), 3);

  const items = await one<mysql.RowDataPacket>(
    `SELECT COUNT(*) AS n FROM inventory_items i
       JOIN product_variants v ON v.id = i.variant_id
      WHERE v.product_id = ?`,
    [id],
  );
  expect('6. an inventory item per variant', Number(items!.n), 3);

  const levels = await one<mysql.RowDataPacket>(
    `SELECT COUNT(*) AS n, SUM(l.stocked_quantity) AS stocked,
            SUM(l.reserved_quantity) AS reserved
       FROM inventory_levels l
       JOIN inventory_items i ON i.id = l.inventory_item_id
       JOIN product_variants v ON v.id = i.variant_id
      WHERE v.product_id = ?`,
    [id],
  );
  expect('7. a stock level per item', Number(levels!.n), 3);
  expect('   opening stock on each', Number(levels!.stocked), 12);
  /* Reserved belongs to orders in progress and must start empty, or
   * the piece is born with stock already spoken for. */
  expect('   and nothing reserved yet', Number(levels!.reserved), 0);

  const location = await one<mysql.RowDataPacket>(
    `SELECT COUNT(DISTINCT l.location_id) AS n FROM inventory_levels l
       JOIN inventory_items i ON i.id = l.inventory_item_id
       JOIN product_variants v ON v.id = i.variant_id
      WHERE v.product_id = ?`,
    [id],
  );
  expect('8. all in one stock location', Number(location!.n), 1);

  /* ---------------------------------------------------------------- */
  console.log('\nMade to order changes what may be bought');
  /* ---------------------------------------------------------------- */

  const mto = await createProductRecord(
    base({
      handle: `ztest-${TAG}-mto`,
      sku: `ZTEST-${TAG}-200`,
      sizes: ['Free Size'],
      madeToOrder: true,
      leadTimeDays: 14,
      openingStock: 0,
      pricePaise: 90_000,
      status: 'active',
    }),
    null,
  );
  expect('created', mto.ok, true);
  if (mto.ok) {
    created.push(mto.productId);
    const variant = await one<mysql.RowDataPacket>(
      'SELECT sku, inventory_policy FROM product_variants WHERE product_id = ?',
      [mto.productId],
    );
    expect(
      'a cut-to-order piece sells on an empty shelf',
      variant!.inventory_policy,
      'continue',
    );
    expect('"Free Size" closes up in the code', variant!.sku, `ZTEST-${TAG}-200-FREESIZE`);

    const row = await one<mysql.RowDataPacket>(
      'SELECT status, published_at, tax_rate_bp, lead_time_days FROM products WHERE id = ?',
      [mto.productId],
    );
    expect('an active piece gets a published date', Boolean(row!.published_at), true);
    expect('under ₹1,000 is taxed at 5%', Number(row!.tax_rate_bp), 500);
    expect('and the lead time is kept', Number(row!.lead_time_days), 14);
  }

  /* ---------------------------------------------------------------- */
  console.log('\nRefusals, each with its own reason');
  /* ---------------------------------------------------------------- */

  const dupeHandle = await createProductRecord(
    base({ sku: `ZTEST-${TAG}-300` }),
    null,
  );
  expect('the same web address is refused', dupeHandle, {
    ok: false,
    reason: 'handle_taken',
  });

  const dupeSku = await createProductRecord(
    base({ handle: `ztest-${TAG}-other` }),
    null,
  );
  expect('the same style code is refused', dupeSku, {
    ok: false,
    reason: 'sku_taken',
  });

  const noCategory = await createProductRecord(
    base({ handle: `ztest-${TAG}-nc`, sku: `ZTEST-${TAG}-400`, categoryId: 99_999_999 }),
    null,
  );
  expect('an unknown collection is refused', noCategory, {
    ok: false,
    reason: 'no_category',
  });

  const noSizes = await createProductRecord(
    base({ handle: `ztest-${TAG}-ns`, sku: `ZTEST-${TAG}-500`, sizes: [] }),
    null,
  );
  expect('a piece with no sizes is refused', noSizes, {
    ok: false,
    reason: 'no_sizes',
  });

  const countAfterRefusals = await one<mysql.RowDataPacket>(
    "SELECT COUNT(*) AS n FROM products WHERE sku LIKE ?",
    [`ZTEST-${TAG}-%`],
  );
  expect('and none of them left a row behind', Number(countAfterRefusals!.n), 2);

  /* ---------------------------------------------------------------- */
  console.log('\nA failure partway through leaves nothing');
  /* ---------------------------------------------------------------- */

  /* product_variants.sku is unique. Planting the code that the M
   * variant of the next piece is going to generate makes the insert
   * fail AFTER the products row has been written - which is the only
   * way to find out whether the transaction is real. Without it the
   * catalogue would be left holding a product with one size and no
   * stock, looking perfectly normal in the admin list. */
  await raw.query(
    `INSERT INTO product_variants
       (product_id, title, sku, position, price_paise, inventory_policy, taxable, is_active)
     VALUES (?, 'PLANTED', ?, 99, 100, 'deny', 1, 0)`,
    [id, `ZTEST-${TAG}-600-M`],
  );

  const doomed = await createProductRecord(
    base({
      handle: `ztest-${TAG}-doomed`,
      sku: `ZTEST-${TAG}-600`,
      sizes: ['S', 'M'],
    }),
    null,
  );
  expect('the create is reported as failed', doomed.ok, false);

  const ghost = await one<mysql.RowDataPacket>(
    'SELECT COUNT(*) AS n FROM products WHERE handle = ?',
    [`ztest-${TAG}-doomed`],
  );
  expect('no half-written product survived', Number(ghost!.n), 0);

  /* The size BEFORE the one that collided. It inserted successfully
   * and must have been rolled back with everything else. */
  const orphan = await one<mysql.RowDataPacket>(
    'SELECT COUNT(*) AS n FROM product_variants WHERE sku = ?',
    [`ZTEST-${TAG}-600-S`],
  );
  expect('nor the variant written just before the failure', Number(orphan!.n), 0);

  const orphanOption = await one<mysql.RowDataPacket>(
    `SELECT COUNT(*) AS n FROM product_options o
      WHERE o.product_id NOT IN (SELECT id FROM products)`,
    [],
  );
  expect('no options left pointing at nothing', Number(orphanOption!.n), 0);
} finally {
  if (created.length > 0) {
    const list = created.join(',');
    /* Bottom-up rather than trusting cascades, so a missing foreign
     * key in some environment cannot leave test rows in a catalogue. */
    await raw.query(
      `DELETE l FROM inventory_levels l
         JOIN inventory_items i ON i.id = l.inventory_item_id
         JOIN product_variants v ON v.id = i.variant_id
        WHERE v.product_id IN (${list})`,
    );
    await raw.query(
      `DELETE i FROM inventory_items i
         JOIN product_variants v ON v.id = i.variant_id
        WHERE v.product_id IN (${list})`,
    );
    await raw.query(
      `DELETE vov FROM variant_option_values vov
         JOIN product_variants v ON v.id = vov.variant_id
        WHERE v.product_id IN (${list})`,
    );
    await raw.query(`DELETE FROM product_variants WHERE product_id IN (${list})`);
    await raw.query(
      `DELETE pov FROM product_option_values pov
         JOIN product_options o ON o.id = pov.option_id
        WHERE o.product_id IN (${list})`,
    );
    await raw.query(`DELETE FROM product_options WHERE product_id IN (${list})`);
    await raw.query(`DELETE FROM product_images WHERE product_id IN (${list})`);
    await raw.query(
      `DELETE FROM audit_log WHERE entity_type = 'product' AND entity_id IN (${list})`,
    );
    await raw.query(`DELETE FROM products WHERE id IN (${list})`);
  }
  await raw.end();
}

console.log(failures === 0 ? '\nall passed' : `\n${failures} failed`);
process.exit(failures === 0 ? 0 : 1);
