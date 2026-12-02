/* ==================================================================
 *  Export the catalogue as SQL
 *  ------------------------------------------------------------------
 *    npm run db:seed-sql
 *
 *  Writes exports/seed.sql from whatever is in your local database, so
 *  the production catalogue can be loaded through phpMyAdmin.
 *
 *  This exists because Hostinger's database host is "localhost" from
 *  the application's point of view - which means it is NOT reachable
 *  from your own machine, so `npm run db:seed` cannot be pointed at
 *  production without enabling remote MySQL first.
 *
 *  Only the catalogue is exported. Orders, customers, enquiries,
 *  sessions and settings are deliberately left out: they are either
 *  local test data or things production should own itself.
 * ================================================================== */

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

import mysql from 'mysql2/promise';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'exports', 'seed.sql');

/* Parents before children, so foreign keys are always satisfied. */
const TABLES = [
  'stock_locations',
  'categories',
  'products',
  'product_options',
  'product_option_values',
  'product_variants',
  'variant_option_values',
  'product_images',
  'inventory_items',
  'inventory_levels',
];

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

/** Quote a value for SQL. Never string-concatenate user data elsewhere. */
function literal(value) {
  if (value === null || value === undefined) return 'NULL';
  if (typeof value === 'number') return String(value);
  if (typeof value === 'boolean') return value ? '1' : '0';
  if (value instanceof Date) {
    return `'${value.toISOString().slice(0, 19).replace('T', ' ')}'`;
  }
  if (Buffer.isBuffer(value)) return `'${value.toString('hex')}'`;
  if (typeof value === 'object') return connection.escape(JSON.stringify(value));
  return connection.escape(value);
}

const parts = [
  '-- You & Me catalogue',
  `-- Generated ${new Date().toISOString()}`,
  '--',
  '-- Run AFTER schema.sql, on a database that has the tables but no',
  '-- products yet. Safe to re-run: each row is replaced, not doubled.',
  '--',
  '-- Orders, customers and settings are not included - production',
  '-- owns those.',
  '',
  'SET NAMES utf8mb4;',
  'SET FOREIGN_KEY_CHECKS = 0;',
  '',
];

let total = 0;

for (const table of TABLES) {
  const [rows] = await connection.query(`SELECT * FROM \`${table}\``);
  if (rows.length === 0) {
    parts.push(`-- ${table}: empty`, '');
    continue;
  }

  const columns = Object.keys(rows[0]);
  parts.push(`-- ${table} (${rows.length} rows)`);

  for (const row of rows) {
    const values = columns.map((column) => literal(row[column]));
    /* REPLACE rather than INSERT so running this twice cannot create
     * duplicate products - it overwrites by primary key instead. */
    parts.push(
      `REPLACE INTO \`${table}\` (${columns
        .map((c) => `\`${c}\``)
        .join(', ')}) VALUES (${values.join(', ')});`,
    );
  }
  parts.push('');
  total += rows.length;
}

parts.push('SET FOREIGN_KEY_CHECKS = 1;', '', '-- done');

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, parts.join('\n') + '\n', 'utf8');

console.log(`Wrote ${path.relative(ROOT, OUT)}`);
console.log(`  ${total} rows across ${TABLES.length} tables`);
console.log(`  ${(fs.statSync(OUT).size / 1024).toFixed(1)} KB`);
console.log('\nRun schema.sql first, then this one.');

await connection.end();
