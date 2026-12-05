#!/usr/bin/env node
/* ==================================================================
 *  Import pieces and their photographs
 *  ------------------------------------------------------------------
 *  Reads a manifest and drives the two import endpoints, so a shoot
 *  becomes a catalogue in one run instead of an afternoon of forms.
 *
 *    node scripts/import-catalogue.mjs \
 *      --manifest pieces.json \
 *      --base https://yandm.in \
 *      --secret "$IMPORT_SECRET"
 *
 *    --dry-run     say what would happen, send nothing
 *    --photos-only skip creation, attach photographs to pieces that
 *                  already exist (use after a partial run)
 *    --ledger F    remember what has been uploaded, and never upload
 *                  the same photograph to the same piece twice
 *    --max-edge N  shrink before sending (default 2400, 0 to send the
 *                  original)
 *
 *  Plain JavaScript, using only runtime dependencies, like
 *  scripts/migrate.mjs.
 *
 *  SHRINKS BEFORE SENDING, by default. The server stores at most
 *  2000px on the longest edge whatever arrives, so a 17MB 30MP
 *  original and a 1.5MB resized copy produce the same stored file -
 *  the difference is thirteen files of 90MB crossing a home upload
 *  connection instead of 20MB, and a 17MB Buffer held in memory on a
 *  shared host instead of a small one. The server still decodes and
 *  re-encodes everything it receives, so this changes nothing about
 *  EXIF being stripped or a crafted file being defused; it only
 *  avoids carrying pixels that are about to be thrown away.
 *
 *  RE-RUNNABLE, WITH --ledger. Creating a piece is already safe to
 *  repeat: the endpoint answers handle_taken and the run carries on to
 *  the photographs. Photographs are not, because positions APPEND -
 *  run the same manifest twice without a ledger and every piece ends
 *  up with each photograph twice, at MAX(position)+1. The ledger is a
 *  small JSON file keyed by base URL, handle and the SHA-256 of the
 *  bytes actually sent, so a second run skips what landed the first
 *  time and retries only what did not. Keyed by content rather than by
 *  filename, so renaming a file does not re-upload it, and keyed by
 *  base so a local rehearsal never masks the real run.
 *
 *  EVERY PIECE ARRIVES AS A DRAFT. The endpoint forces that and this
 *  cannot override it. Nothing imported is visible to a customer
 *  until someone opens the admin and publishes it, which is the point
 *  - a price typed in a hurry should not be able to become a quote.
 * ================================================================== */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const flag = (name, fallback = null) => {
  const at = args.indexOf(`--${name}`);
  return at === -1 ? fallback : (args[at + 1] ?? fallback);
};
const has = (name) => args.includes(`--${name}`);

const manifestPath = flag('manifest');
const base = (flag('base') ?? 'http://localhost:3000').replace(/\/+$/, '');
const secret = flag('secret') ?? process.env.IMPORT_SECRET ?? '';
const dryRun = has('dry-run');
const photosOnly = has('photos-only');
const maxEdge = Number(flag('max-edge', '2400'));
const ledgerPath = flag('ledger');

/* { "<base>|<handle>|<sha256>": "<iso date>" }. Absent file means an
 * empty ledger rather than an error: the first run has nothing to
 * remember yet, and making that a failure would be a trap. */
const ledger = (() => {
  if (!ledgerPath || !fs.existsSync(ledgerPath)) return {};
  try {
    return JSON.parse(fs.readFileSync(ledgerPath, 'utf8'));
  } catch {
    console.error(`Ledger ${ledgerPath} is not readable JSON. Refusing to run,`);
    console.error('because continuing would upload everything a second time.');
    process.exit(2);
  }
})();
const ledgerKey = (handle, bytes) =>
  `${base}|${handle}|${crypto.createHash('sha256').update(bytes).digest('hex')}`;
const saveLedger = () => {
  if (ledgerPath) fs.writeFileSync(ledgerPath, JSON.stringify(ledger, null, 2));
};

/* Optional, and the import works without it - it just sends the
 * originals, which is also correct, only slower. */
let sharp = null;
if (maxEdge > 0) {
  try {
    ({ default: sharp } = await import('sharp'));
  } catch {
    console.log('sharp is not available; sending originals unchanged.');
  }
}

async function bytesFor(file) {
  const original = fs.readFileSync(file);
  if (!sharp) return { bytes: original, note: '' };
  try {
    const resized = await sharp(original)
      .rotate()
      .resize({ width: maxEdge, height: maxEdge, fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 90, mozjpeg: true })
      .toBuffer();
    /* Only worth it if it actually helped. A small file re-encoded can
     * come out larger, and sending a bigger file to save bandwidth
     * would be a silly way to lose. */
    if (resized.length < original.length) {
      const mb = (n) => (n / 1048576).toFixed(1);
      return { bytes: resized, note: `  (${mb(original.length)}MB -> ${mb(resized.length)}MB)` };
    }
  } catch {
    /* Unreadable here is not necessarily unreadable there; let the
     * server be the one to refuse it, with its own message. */
  }
  return { bytes: original, note: '' };
}

if (!manifestPath) {
  console.error('Need --manifest <file.json>.');
  process.exit(2);
}
if (!dryRun && !secret) {
  console.error('Need --secret, or IMPORT_SECRET in the environment.');
  process.exit(2);
}

const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

/* Only so a dry run can show the photograph steps. The real handle is
 * whatever the server returns, because slugifyHandle lives there and
 * this must not become a second, drifting copy of it. */
const previewHandle = (title) =>
  title
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
const photoDir = manifest.photoDir;
const auth = { Authorization: `Bearer ${secret}` };

/* Check every file before sending anything. Discovering a missing
 * photograph halfway through leaves a catalogue half illustrated, and
 * the half that landed is the part you then have to unpick by hand. */
const missing = [];
for (const piece of manifest.pieces) {
  for (const photo of piece.photos ?? []) {
    if (!fs.existsSync(path.join(photoDir, photo.file))) {
      missing.push(`${piece.title}: ${photo.file}`);
    }
  }
}
if (missing.length) {
  console.error('Missing photographs, nothing sent:');
  for (const line of missing) console.error('  ' + line);
  process.exit(1);
}

const totalPhotos = manifest.pieces.reduce(
  (sum, piece) => sum + (piece.photos?.length ?? 0),
  0,
);
console.log(
  `${manifest.pieces.length} pieces, ${totalPhotos} photographs -> ${base}` +
    (dryRun ? '   [DRY RUN]' : ''),
);
console.log('');

let created = 0;
let uploaded = 0;
let skipped = 0;
const problems = [];

for (const piece of manifest.pieces) {
  /* A --photos-only manifest carries no category or price, because the
   * piece already exists and those would be ignored. Printing them as
   * "undefined" made a correct run look broken. */
  const label =
    piece.category && piece.priceRupees
      ? `  (${piece.category}, Rs ${piece.priceRupees})`
      : '';
  console.log(`${piece.title}${label}`);

  let handle = piece.handle ?? null;

  if (!photosOnly) {
    if (dryRun) {
      handle = piece.handle ?? previewHandle(piece.title);
      console.log(`   would create as draft -> ${handle}`);
    } else {
      const response = await fetch(`${base}/api/import/product`, {
        method: 'POST',
        headers: { ...auth, 'Content-Type': 'application/json' },
        body: JSON.stringify(piece),
      });
      const result = await response.json().catch(() => ({}));

      if (response.ok && result.ok) {
        handle = result.handle;
        created += 1;
        console.log(
          `   created  ${result.handle}  ${result.sku}  ${result.variants} sizes  [draft]`,
        );
      } else if (result.reason === 'handle_taken') {
        handle = result.handle;
        console.log(`   exists already (${handle}) - will still add photographs`);
      } else {
        problems.push(`${piece.title}: ${result.message ?? result.reason ?? response.status}`);
        console.log(`   FAILED  ${result.message ?? result.reason ?? response.status}`);
        continue;
      }
    }
  }

  if (!handle) {
    problems.push(`${piece.title}: no handle to attach photographs to`);
    continue;
  }

  /* One photograph per request, in manifest order. Positions append,
   * so the first file listed becomes the shop card and the second the
   * hover image - which is why order in the manifest is meaningful. */
  for (const [index, photo] of (piece.photos ?? []).entries()) {
    const label = `${index + 1}/${piece.photos.length} ${photo.file}`;
    if (dryRun) {
      console.log(`   would upload ${label}`);
      continue;
    }

    const file = path.join(photoDir, photo.file);
    const { bytes, note } = await bytesFor(file);

    /* Hashed AFTER shrinking, because what the ledger has to identify
     * is the thing that was actually sent. Changing --max-edge changes
     * the bytes and so re-uploads, which is the honest answer: it is a
     * different photograph as far as the server is concerned. */
    const key = ledgerKey(handle, bytes);
    if (ledger[key]) {
      skipped += 1;
      console.log(`   already  ${label}  (uploaded ${ledger[key].slice(0, 10)})`);
      continue;
    }

    const form = new FormData();
    form.set('handle', handle);
    form.set('alt', photo.alt ?? '');
    form.set('file', new Blob([bytes], { type: 'image/jpeg' }), photo.file);

    const response = await fetch(`${base}/api/import/photo`, {
      method: 'POST',
      headers: auth,
      body: form,
    });
    const result = await response.json().catch(() => ({}));

    if (response.ok && result.ok) {
      uploaded += 1;
      ledger[key] = new Date().toISOString();
      /* Written per photograph, not at the end: a run killed halfway
       * must not forget what it already did, or the retry duplicates
       * exactly the part that succeeded. */
      saveLedger();
      console.log(
        `   uploaded ${label}${note}  -> ${result.path}  position ${result.position}`,
      );
      /* Advisory, from the server. Printed under the file it belongs
       * to rather than collected at the end, because a warning three
       * screens away from the photograph it is about gets scrolled
       * past. These never fail the run. */
      for (const warning of result.warnings ?? []) {
        console.log(`      note: ${warning}`);
      }
    } else {
      problems.push(`${piece.title} / ${photo.file}: ${result.message ?? response.status}`);
      console.log(`   FAILED   ${label}  ${result.message ?? response.status}`);
    }
  }
  console.log('');
}

console.log('-'.repeat(64));
console.log(
  `${created} pieces created, ${uploaded} photographs uploaded` +
    (skipped ? `, ${skipped} already there` : ''),
);
if (problems.length) {
  console.log(`\n${problems.length} problem(s):`);
  for (const line of problems) console.log('  ' + line);
}
console.log(
  '\nEverything arrives as a DRAFT and is invisible to customers.' +
    '\nOpen /admin/products, check the prices, then publish.' +
    '\nClear IMPORT_SECRET when you are done.',
);
process.exit(problems.length ? 1 : 0);
