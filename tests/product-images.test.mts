/**
 * Attaching photographs, against the real database.
 *
 *   npm run test:db
 *
 * The admin form and /api/import/photo both go through
 * attachProductImages now, which is the point of it existing: two
 * implementations of "where does this photograph sit in the gallery"
 * is two chances to disagree, and this shop has already had the
 * symptom once - two rows claiming position 1, and MySQL free to
 * order a tie however it likes, so the picture on the shop card was
 * undefined.
 *
 * Needs UPLOAD_DIR unset or writable: real files are written through
 * sharp and deleted in `finally`, because a test that stubs the image
 * pipeline would not prove the row and the file agree.
 */
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

import mysql from 'mysql2/promise';
import sharp from 'sharp';

import { MAX_PER_PRODUCT, attachProductImages } from '@/lib/product-images';
import { resolveUploadPath } from '@/lib/uploads';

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

/** A real JPEG, so sharp has something genuine to decode. */
async function jpeg(label: string): Promise<File> {
  const bytes = await sharp({
    create: {
      width: 1200,
      height: 1600,
      channels: 3,
      background: { r: 190, g: 170, b: 150 },
    },
  })
    .jpeg()
    .toBuffer();
  return new File([new Uint8Array(bytes)], `${label}.jpg`, {
    type: 'image/jpeg',
  });
}

const suffix = crypto.randomBytes(4).toString('hex');
const handle = `ztest-photos-${suffix}`;
const written: string[] = [];
let productId: number | null = null;

try {
  const [catRows] = await raw.query<mysql.RowDataPacket[]>(
    'SELECT id FROM categories ORDER BY position LIMIT 1',
  );
  const categoryId = catRows[0]?.id as number | undefined;
  if (!categoryId) throw new Error('No categories; run npm run db:seed first.');

  /* Price lives on the variants, not here, so a bare product row is
   * enough for what this exercises. created_at and updated_at default
   * to CURRENT_TIMESTAMP. */
  const [insert] = await raw.execute<mysql.ResultSetHeader>(
    `INSERT INTO products (handle, title, sku, category_id, status)
     VALUES (?, ?, ?, ?, 'active')`,
    [handle, 'ZTEST Photo Piece', `ZTEST-${suffix}`, categoryId],
  );
  productId = insert.insertId;

  /* ================================================================
   *  1. The first photograph becomes the shop card
   * ================================================================ */

  const first = await attachProductImages({
    handle,
    files: [await jpeg('one')],
    alts: ['A linen wrap dress, photographed from the front'],
    actor: { id: null, email: null, action: 'images_imported' },
  });

  expect('the first attach succeeds', first.ok, true);
  if (first.ok) {
    expect('it reports one stored', first.stored, 1);
    expect('and takes position 0', first.positions, [0]);
    written.push(first.paths[0]!);

    /* The row is useless if the file is not really there. */
    const onDisk = resolveUploadPath(first.paths[0]!.replace('/uploads/', ''));
    const stat = onDisk ? await fs.stat(onDisk).catch(() => null) : null;
    expect('the file exists on disk', stat !== null && stat.size > 0, true);
  }

  /* ================================================================
   *  2. Appending never displaces what is already there
   * ----------------------------------------------------------------
   *  The bug this prevents: an upload landing at position 0 and
   *  silently becoming the picture on the shop grid and in the
   *  WhatsApp preview.
   * ================================================================ */

  const second = await attachProductImages({
    handle,
    files: [await jpeg('two'), await jpeg('three')],
    alts: ['Side view', 'The tie detail at the waist'],
    actor: { id: null, email: null, action: 'images_imported' },
  });

  expect('a later attach succeeds', second.ok, true);
  if (second.ok) {
    expect('positions continue rather than restart', second.positions, [1, 2]);
    written.push(...second.paths);
  }

  const [rows] = await raw.query<mysql.RowDataPacket[]>(
    'SELECT position, alt, width, height FROM product_images WHERE product_id = ? ORDER BY position',
    [productId],
  );

  expect(
    'every position is distinct and in sequence',
    rows.map((r) => r.position),
    [0, 1, 2],
  );
  expect(
    'each photograph kept its own label',
    rows.map((r) => r.alt),
    [
      'A linen wrap dress, photographed from the front',
      'Side view',
      'The tie detail at the waist',
    ],
  );

  /* Dimensions are recorded, or the product page cannot reserve space
   * and the layout jumps as each photograph loads. */
  expect(
    'dimensions are stored for every row',
    rows.every((r) => Number(r.width) > 0 && Number(r.height) > 0),
    true,
  );

  /* 1200x1600 is already under the 2000px cap, so sharp should have
   * left the size alone rather than scaling it up. */
  expect('a small photograph is not upscaled', [rows[0]?.width, rows[0]?.height], [1200, 1600]);

  /* ================================================================
   *  3. An empty label falls back to the product title
   * ================================================================ */

  const unlabelled = await attachProductImages({
    handle,
    files: [await jpeg('four')],
    alts: ['   '],
    actor: { id: null, email: null, action: 'images_imported' },
  });
  if (unlabelled.ok) written.push(...unlabelled.paths);

  const [fallback] = await raw.query<mysql.RowDataPacket[]>(
    'SELECT alt FROM product_images WHERE product_id = ? ORDER BY position DESC LIMIT 1',
    [productId],
  );
  expect(
    'a blank label becomes the product title, never empty',
    fallback[0]?.alt,
    'ZTEST Photo Piece',
  );

  /* ================================================================
   *  4. The refusals
   * ================================================================ */

  const missing = await attachProductImages({
    handle: `ztest-nope-${suffix}`,
    files: [await jpeg('five')],
    actor: { id: null, email: null, action: 'images_imported' },
  });
  expect(
    'an unknown handle is refused, not created',
    missing.ok === false && missing.reason,
    'no_product',
  );

  const none = await attachProductImages({
    handle,
    files: [],
    actor: { id: null, email: null, action: 'images_imported' },
  });
  expect(
    'no files is refused',
    none.ok === false && none.reason,
    'no_files',
  );

  const empty = await attachProductImages({
    handle,
    files: [new File([], 'empty.jpg', { type: 'image/jpeg' })],
    actor: { id: null, email: null, action: 'images_imported' },
  });
  expect(
    'a zero-byte file counts as no file',
    empty.ok === false && empty.reason,
    'no_files',
  );

  /* The cap is checked against the batch, not per file, or ten
   * requests of one would walk straight past it. */
  const overflow = await attachProductImages({
    handle,
    files: await Promise.all(
      Array.from({ length: MAX_PER_PRODUCT }, (_, i) => jpeg(`over${i}`)),
    ),
    actor: { id: null, email: null, action: 'images_imported' },
  });
  expect(
    'a batch that would exceed the cap is refused whole',
    overflow.ok === false && overflow.reason,
    'too_many',
  );

  const [afterOverflow] = await raw.query<mysql.RowDataPacket[]>(
    'SELECT COUNT(*) AS n FROM product_images WHERE product_id = ?',
    [productId],
  );
  expect(
    'and nothing from it was stored',
    Number(afterOverflow[0]?.n),
    4,
  );

  /* ================================================================
   *  5. The audit trail distinguishes an import from a person
   * ================================================================ */

  const [audit] = await raw.query<mysql.RowDataPacket[]>(
    `SELECT action, actor_id, actor_email FROM audit_log
      WHERE entity_type = 'product' AND entity_id = ? ORDER BY id`,
    [String(productId)],
  );
  expect(
    'every attach left an audit entry',
    audit.map((r) => r.action),
    ['images_imported', 'images_imported', 'images_imported'],
  );
  expect(
    'an import records no human actor',
    audit.every((r) => r.actor_id === null && r.actor_email === null),
    true,
  );
} finally {
  for (const url of written) {
    const file = resolveUploadPath(url.replace('/uploads/', ''));
    if (file) await fs.unlink(file).catch(() => {});
  }
  if (productId !== null) {
    await raw.execute('DELETE FROM product_images WHERE product_id = ?', [productId]);
    await raw.execute(
      "DELETE FROM audit_log WHERE entity_type = 'product' AND entity_id = ?",
      [String(productId)],
    );
    await raw.execute('DELETE FROM products WHERE id = ?', [productId]);
  }
  await raw.end();
}

console.log(failures === 0 ? '\nall passed' : `\n${failures} FAILED`);
process.exit(failures === 0 ? 0 : 1);
