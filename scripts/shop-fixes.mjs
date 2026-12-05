#!/usr/bin/env node
/* ==================================================================
 *  Shop page fixes - December 2026 review
 *  ------------------------------------------------------------------
 *    node scripts/shop-fixes.mjs --dry-run
 *    node scripts/shop-fixes.mjs --apply
 *    node scripts/shop-fixes.mjs --rollback
 *
 *  Four data changes the review asked for, each decided by the owner:
 *
 *    1  Unpublish Elena Silk Camisole, the last demo piece still live.
 *    2  Point the category tiles at real photographs instead of the
 *       grey "YOU & ME" placeholder that ships with the template.
 *    4  Make the main image of Mayura and Gulaab a full-length front
 *       shot, instead of a fabric detail and a sunglasses close-up.
 *    7  Put the shop in the order the owner chose.
 *
 *  SAFE TO RUN TWICE. Every change is "set this to that" rather than
 *  "add one", so a second run finds the work already done and reports
 *  no change. Nothing is ever deleted - unpublishing sets status to
 *  draft, which is reversible and keeps the photographs, variants and
 *  stock exactly as they are.
 *
 *  THE ROLLBACK IS CAPTURED, NOT GUESSED. --apply reads the current
 *  values and writes them to exports/shop-fixes-undo.json BEFORE
 *  changing anything, and refuses to overwrite that file on a later
 *  run so the ORIGINAL state survives repeated applies. --rollback
 *  plays it back. A rollback written by hand would encode what the
 *  author believed was there; this encodes what was actually there.
 *
 *  Plain JavaScript on runtime dependencies only, like
 *  scripts/migrate.mjs, so it runs on the production server too.
 * ================================================================== */
import fs from 'node:fs';
import mysql from 'mysql2/promise';

const args = process.argv.slice(2);
const has = (n) => args.includes(`--${n}`);
const dryRun = has('dry-run');
const rollback = has('rollback');
const apply = has('apply');
const UNDO = 'exports/shop-fixes-undo.json';

if (!dryRun && !apply && !rollback) {
  console.error('Pass one of --dry-run, --apply or --rollback.');
  process.exit(2);
}

/* ---- what the owner decided ------------------------------------- */

const UNPUBLISH = ['elena-silk-camisole'];

/**
 * Tile cover -> the piece whose main photograph should front it.
 *
 * Named by handle, not by file path, and resolved against whatever
 * database this is run on. A hardcoded /uploads/... path is correct on
 * exactly one server and broken everywhere else, which would have left
 * a rehearsal on a local copy showing four dead tiles and proving
 * nothing. Resolving it also means the tile follows the piece: reorder
 * that product's gallery later and the tile picks up the new first
 * photograph on the next run, rather than quietly pointing at an image
 * that is no longer the one customers see first.
 */
const CATEGORY_COVER = {
  sarees: 'nilambari-painted-saree',
  dresses: 'neelofar-shirt-dress',
  'kurta-sets': 'nartaki-angrakha-kurta',
  occasion: 'jashn-bridal-lehenga',
};

/* Gallery order: front, back, close-up, then the rest. Listed by the
 * tail of the stored path, so a row is matched by its file rather
 * than by a position that this script is about to change. */
const IMAGE_ORDER = {
  'mayura-saree': [
    '853d71289e94a944', // draped front
    'bcdfe3a2fb60015b', // full length
    'ed8a99f933895680', // border detail, was the main image
  ],
  'gulaab-embroidered-saree': [
    'ebc8203be60be5cc', // full length front
    '4e1afd39ee2f94a9', // back
    '05c24f0cb182d093', // blouse and dupatta close-up, was the main image
    '6b0b7f6044c77b57', // dupatta over the head
    'a9bb37776686f336', // front, beside the tree
    'a6ea94e4fc249711', // movement
    '4d1ef748e1022ab7', // seated
  ],
};

const PRODUCT_ORDER = [
  'nilambari-painted-saree', 'gulaab-embroidered-saree', 'mayura-saree',
  'raat-ki-rani-floral-saree', 'jashn-bridal-lehenga',
  'nartaki-angrakha-kurta', 'aranya-panelled-kurta', 'putuli-doll-motif-kurta',
  'pasapali-ikat-gown', 'neelofar-shirt-dress', 'kanan-checked-shirt-dress',
  'putuli-peplum-top',
  'elena-silk-camisole', // unpublished, so last in any case
];

/* ---- run --------------------------------------------------------- */

const url = process.env.DATABASE_URL;
if (!url) { console.error('DATABASE_URL is not set.'); process.exit(2); }
const db = await mysql.createConnection(url);

/**
 * MySQL DATETIME wants "YYYY-MM-DD HH:MM:SS".
 *
 * mysql2 hands a DATETIME back as a JS Date, JSON.stringify turns that
 * into "2026-11-30T09:00:18.000Z", and MySQL rejects it - so the undo
 * file round-tripped into something the rollback could not write back.
 * It failed on the very first row, which is the worst possible moment
 * for a rollback to fail: the thing you reach for when something has
 * already gone wrong. Caught on a local rehearsal rather than during a
 * real one, which is the entire point of rehearsing.
 */
const toMysqlDate = (value) => {
  if (value === null || value === undefined) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const pad = (n) => String(n).padStart(2, '0');
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
  );
};

const changes = [];
const note = (what) => { changes.push(what); console.log('   ' + what); };
const run = async (sql, params) => {
  if (dryRun) return { affectedRows: 0 };
  const [res] = await db.execute(sql, params);
  return res;
};

try {
  if (rollback) {
    if (!fs.existsSync(UNDO)) {
      console.error(`No ${UNDO}. Nothing to roll back to.`);
      process.exit(1);
    }
    const undo = JSON.parse(fs.readFileSync(UNDO, 'utf8'));
    console.log(`Rolling back to the state captured ${undo.capturedAt}\n`);

    for (const row of undo.products) {
      await run(
        'UPDATE products SET status=?, published_at=?, position=? WHERE handle=? LIMIT 1',
        [row.status, toMysqlDate(row.published_at), row.position, row.handle],
      );
    }
    note(`${undo.products.length} products: status, publish date and order restored`);

    for (const row of undo.categories) {
      await run('UPDATE categories SET image_path=? WHERE slug=? LIMIT 1',
        [row.image_path, row.slug]);
    }
    note(`${undo.categories.length} category tile images restored`);

    for (const row of undo.images) {
      await run('UPDATE product_images SET position=? WHERE id=? LIMIT 1',
        [row.position, row.id]);
    }
    note(`${undo.images.length} photograph positions restored`);

    console.log('\nRolled back. Nothing was deleted at any point.');
    process.exit(0);
  }

  /* ---- capture the undo file, once ------------------------------- */
  const handles = [...new Set([
    ...UNPUBLISH, ...PRODUCT_ORDER, ...Object.keys(IMAGE_ORDER),
    ...Object.values(CATEGORY_COVER),
  ])];
  const ph = handles.map(() => '?').join(',');
  const [prodRows] = await db.query(
    `SELECT id, handle, status, published_at, position FROM products WHERE handle IN (${ph})`, handles);
  const [catRows] = await db.query('SELECT slug, image_path FROM categories');
  const [imgRows] = await db.query(
    `SELECT i.id, i.position, i.path, p.handle FROM product_images i
     JOIN products p ON p.id = i.product_id
     WHERE p.handle IN (${Object.keys(IMAGE_ORDER).map(() => '?').join(',')})`,
    Object.keys(IMAGE_ORDER));

  if (!dryRun) {
    if (fs.existsSync(UNDO)) {
      console.log(`${UNDO} already exists - keeping the ORIGINAL state it holds.\n`);
    } else {
      fs.mkdirSync('exports', { recursive: true });
      fs.writeFileSync(UNDO, JSON.stringify({
        capturedAt: new Date().toISOString(),
        /* Normalised on the way in as well as on the way out, so the
         * file is readable by a person and writable by MySQL. */
        products: prodRows.map((r) => ({ ...r, published_at: toMysqlDate(r.published_at) })),
        categories: catRows, images: imgRows,
      }, null, 2));
      console.log(`Captured the current state to ${UNDO}\n`);
    }
  }

  const byHandle = Object.fromEntries(prodRows.map((r) => [r.handle, r]));

  /* ---- 1. unpublish ---------------------------------------------- */
  console.log('1. Unpublish the last demo piece');
  for (const handle of UNPUBLISH) {
    const row = byHandle[handle];
    if (!row) { note(`${handle}: not in this database, skipped`); continue; }
    if (row.status === 'draft') { note(`${handle}: already a draft, no change`); continue; }
    await run("UPDATE products SET status='draft', published_at=NULL WHERE handle=? LIMIT 1", [handle]);
    note(`${handle}: ${row.status} -> draft`);
  }

  /* ---- 2. category tiles ----------------------------------------- */
  console.log('\n2. Category tiles');
  const catBySlug = Object.fromEntries(catRows.map((r) => [r.slug, r]));
  for (const [slug, handle] of Object.entries(CATEGORY_COVER)) {
    const row = catBySlug[slug];
    if (!row) { note(`${slug}: no such category, skipped`); continue; }
    const product = byHandle[handle];
    if (!product) { note(`${slug}: ${handle} is not in this database, skipped`); continue; }
    const [[cover]] = await db.query(
      'SELECT path FROM product_images WHERE product_id=? ORDER BY position ASC LIMIT 1',
      [product.id],
    );
    if (!cover) { note(`${slug}: ${handle} has no photographs, skipped`); continue; }
    if (row.image_path === cover.path) { note(`${slug}: already set, no change`); continue; }
    await run('UPDATE categories SET image_path=? WHERE slug=? LIMIT 1', [cover.path, slug]);
    note(`${slug}: ${row.image_path ?? '(none)'} -> ${cover.path}  (${handle})`);
  }

  /* ---- 4. main image --------------------------------------------- */
  console.log('\n4. Gallery order');
  for (const [handle, wanted] of Object.entries(IMAGE_ORDER)) {
    const mine = imgRows.filter((r) => r.handle === handle);
    if (!mine.length) { note(`${handle}: no photographs in this database, skipped`); continue; }
    let moved = 0, missing = 0;
    for (const [index, fragment] of wanted.entries()) {
      const row = mine.find((r) => r.path.includes(fragment));
      if (!row) { missing += 1; continue; }
      if (row.position === index) continue;
      await run('UPDATE product_images SET position=? WHERE id=? LIMIT 1', [index, row.id]);
      moved += 1;
    }
    note(`${handle}: ${moved} photograph(s) moved${missing ? `, ${missing} not found here` : ''}`);
  }

  /* ---- 7. shop order --------------------------------------------- */
  console.log('\n7. Shop order');
  let reordered = 0, absent = 0;
  for (const [index, handle] of PRODUCT_ORDER.entries()) {
    const row = byHandle[handle];
    if (!row) { absent += 1; continue; }
    if (row.position === index) continue;
    await run('UPDATE products SET position=? WHERE handle=? LIMIT 1', [index, handle]);
    reordered += 1;
  }
  note(`${reordered} product(s) repositioned${absent ? `, ${absent} not in this database` : ''}`);

  console.log('\n' + '-'.repeat(64));
  console.log(dryRun
    ? 'DRY RUN - nothing was written.'
    : `Done. ${changes.length} step(s). Undo with:  node scripts/shop-fixes.mjs --rollback`);
} finally {
  await db.end();
}
