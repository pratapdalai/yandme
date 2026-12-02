/* ==================================================================
 *  Export the whole schema as one SQL file
 *  ------------------------------------------------------------------
 *    npm run db:sql
 *
 *  Writes exports/schema.sql, which you can paste into phpMyAdmin.
 *  That matters on shared hosting, where you may not have a shell to
 *  run `npm run db:migrate` from.
 *
 *  It also writes the rows Drizzle uses to track which migrations have
 *  run. Without those, the next `db:migrate` would try to create every
 *  table again and fail on the first one that already exists.
 * ================================================================== */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DRIZZLE = path.join(ROOT, 'drizzle');
const OUT = path.join(ROOT, 'exports', 'schema.sql');

const journal = JSON.parse(
  fs.readFileSync(path.join(DRIZZLE, 'meta', '_journal.json'), 'utf8'),
);

const parts = [
  '-- You & Me schema',
  `-- Generated ${new Date().toISOString()}`,
  '--',
  '-- Paste this into phpMyAdmin (hPanel -> Databases -> phpMyAdmin),',
  '-- having first selected your database. Run it ONCE on an empty',
  '-- database.',
  '--',
  '-- It ends by recording these migrations as applied, so a later',
  '-- `npm run db:migrate` picks up from here instead of starting over.',
  '',
  'SET NAMES utf8mb4;',
  'SET time_zone = "+00:00";',
  '',
];

const applied = [];

for (const entry of journal.entries) {
  const file = path.join(DRIZZLE, `${entry.tag}.sql`);
  const sql = fs.readFileSync(file, 'utf8');

  // Drizzle identifies a migration by the SHA-256 of its file.
  applied.push({
    hash: crypto.createHash('sha256').update(sql).digest('hex'),
    when: entry.when,
    tag: entry.tag,
  });

  parts.push(`-- ---------- ${entry.tag} ----------`, '');
  // The breakpoint marker is Drizzle's statement separator, not SQL.
  parts.push(sql.split('--> statement-breakpoint').join('').trim(), '');
}

parts.push(
  '-- ---------- migration bookkeeping ----------',
  '',
  'CREATE TABLE IF NOT EXISTS `__drizzle_migrations` (',
  '  `id` SERIAL PRIMARY KEY,',
  '  `hash` text NOT NULL,',
  '  `created_at` bigint',
  ');',
  '',
);

for (const row of applied) {
  parts.push(
    `-- ${row.tag}`,
    `INSERT INTO \`__drizzle_migrations\` (\`hash\`, \`created_at\`) VALUES ('${row.hash}', ${row.when});`,
  );
}

parts.push('', '-- done');

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, parts.join('\n') + '\n', 'utf8');

const tables = (fs.readFileSync(OUT, 'utf8').match(/CREATE TABLE/g) ?? []).length;

console.log(`Wrote ${path.relative(ROOT, OUT)}`);
console.log(`  ${applied.length} migrations, ${tables} tables`);
console.log(`  ${(fs.statSync(OUT).size / 1024).toFixed(1)} KB`);
console.log(
  '\nRun it once, on an empty database. After that use `npm run db:migrate`.',
);
