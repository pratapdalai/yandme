/* ==================================================================
 *  Export only the migrations a database has not run yet
 *  ------------------------------------------------------------------
 *    npm run db:pending-sql -- 5
 *
 *  The argument is the index of the LAST migration already applied
 *  there. Everything after it is written to exports/pending.sql, ready
 *  to paste into phpMyAdmin.
 *
 *  Why this exists alongside db:sql: that one dumps the whole schema
 *  for an EMPTY database and would fail on the first table that
 *  already exists. This one is for a live database with customers in
 *  it, which is a different and far more careful job.
 *
 *  It ends by recording the applied migrations in Drizzle's tracking
 *  table, so a later `npm run db:migrate` picks up from here rather
 *  than trying to replay them.
 *
 *  WARNING PRINTED FOR A REASON: run a backup first. These statements
 *  alter tables that hold real orders.
 * ================================================================== */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DRIZZLE = path.join(ROOT, 'drizzle');
const OUT = path.join(ROOT, 'exports', 'pending.sql');

const lastApplied = Number(process.argv[2]);
if (!Number.isInteger(lastApplied) || lastApplied < -1) {
  console.error(
    'Usage: npm run db:pending-sql -- <index of last applied migration>\n' +
      '  e.g. 5  means 0000-0005 are already there, export 0006 onwards.\n' +
      '  Use -1 for a database with no migrations at all.',
  );
  process.exit(1);
}

const journal = JSON.parse(
  fs.readFileSync(path.join(DRIZZLE, 'meta', '_journal.json'), 'utf8'),
);

const pending = journal.entries.filter((entry) => entry.idx > lastApplied);

if (pending.length === 0) {
  console.log('Nothing pending. That database is already up to date.');
  process.exit(0);
}

const parts = [
  '-- You & Me - pending migrations',
  `-- Generated ${new Date().toISOString()}`,
  '--',
  `-- Applies ${pending.map((p) => p.tag).join(', ')}`,
  '--',
  '-- BEFORE YOU RUN THIS:',
  '--   1. Take a backup. hPanel -> Databases -> phpMyAdmin -> Export.',
  '--      These statements alter tables holding real orders.',
  '--   2. Run it ONCE, with your database selected.',
  '--   3. If a statement fails saying something already exists, stop',
  '--      and say so - it means this database is further ahead than',
  '--      the number you passed, and continuing could skip a step.',
  '--',
  '-- It records these migrations as applied at the end, so a later',
  '-- `npm run db:migrate` carries on from here.',
  '',
  'SET NAMES utf8mb4;',
  'SET time_zone = "+00:00";',
  '',
];

const applied = [];

for (const entry of pending) {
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

parts.push(
  '',
  '-- ---------- check it worked ----------',
  '--',
  '-- Run this afterwards. Every row should say ok.',
  '',
  "SELECT 'rate_limits' AS thing,",
  "       IF(COUNT(*) = 1, 'ok', 'MISSING') AS state",
  '  FROM information_schema.tables',
  ' WHERE table_schema = DATABASE() AND table_name = \'rate_limits\'',
  'UNION ALL',
  "SELECT 'admin_recovery_codes',",
  "       IF(COUNT(*) = 1, 'ok', 'MISSING')",
  '  FROM information_schema.tables',
  ' WHERE table_schema = DATABASE() AND table_name = \'admin_recovery_codes\'',
  'UNION ALL',
  "SELECT 'data_requests',",
  "       IF(COUNT(*) = 1, 'ok', 'MISSING')",
  '  FROM information_schema.tables',
  ' WHERE table_schema = DATABASE() AND table_name = \'data_requests\'',
  'UNION ALL',
  "SELECT 'orders.idempotency_key',",
  "       IF(COUNT(*) = 1, 'ok', 'MISSING')",
  '  FROM information_schema.columns',
  " WHERE table_schema = DATABASE() AND table_name = 'orders'",
  "   AND column_name = 'idempotency_key'",
  'UNION ALL',
  "SELECT 'admin_users.totp_secret',",
  "       IF(COUNT(*) = 1, 'ok', 'MISSING')",
  '  FROM information_schema.columns',
  " WHERE table_schema = DATABASE() AND table_name = 'admin_users'",
  "   AND column_name = 'totp_secret'",
  'UNION ALL',
  "SELECT 'admin_sessions.pending_totp',",
  "       IF(COUNT(*) = 1, 'ok', 'MISSING')",
  '  FROM information_schema.columns',
  " WHERE table_schema = DATABASE() AND table_name = 'admin_sessions'",
  "   AND column_name = 'pending_totp'",
  'UNION ALL',
  "SELECT 'migrations recorded',",
  "       CAST(COUNT(*) AS CHAR)",
  '  FROM `__drizzle_migrations`;',
  '',
  '-- done',
);

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, parts.join('\n') + '\n', 'utf8');

console.log(`Wrote ${path.relative(ROOT, OUT)}`);
console.log(`  ${applied.length} migration(s): ${applied.map((a) => a.tag).join(', ')}`);
console.log(`  ${(fs.statSync(OUT).size / 1024).toFixed(1)} KB`);
console.log('\nBack the database up before running it.');
