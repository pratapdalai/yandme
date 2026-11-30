/* ==================================================================
 *  Run pending migrations
 *  ------------------------------------------------------------------
 *    npm run db:migrate
 *
 *  Applies every .sql file in /drizzle that has not been applied yet,
 *  tracked in drizzle's own __drizzle_migrations table.
 *
 *  Deliberately plain JavaScript using only drizzle-orm and mysql2,
 *  both of which are runtime dependencies. That means this runs on the
 *  production server, where drizzle-kit is not installed.
 *
 *  Back the database up before running this against production.
 * ================================================================== */

import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

import mysql from 'mysql2/promise';
import { drizzle } from 'drizzle-orm/mysql2';
import { migrate } from 'drizzle-orm/mysql2/migrator';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const url = process.env.DATABASE_URL;
if (!url) {
  console.error(
    'DATABASE_URL is not set.\n' +
      '  Local:      npm run db:migrate   (reads .env.local)\n' +
      '  Production: set it in hPanel -> Environment variables',
  );
  process.exit(1);
}

let parsed;
try {
  parsed = new URL(url);
} catch {
  console.error('DATABASE_URL is not a valid URL.');
  process.exit(1);
}

const database = parsed.pathname.replace(/^\//, '');
const target = `${parsed.hostname}:${parsed.port || 3306}/${database}`;

const connection = await mysql.createConnection({
  host: parsed.hostname,
  port: parsed.port ? Number(parsed.port) : 3306,
  user: decodeURIComponent(parsed.username),
  password: decodeURIComponent(parsed.password),
  database,
  timezone: 'Z',
  multipleStatements: true,
  ssl: process.env.DATABASE_SSL === 'true' ? {} : undefined,
});

try {
  console.log(`Migrating ${target} ...`);
  await migrate(drizzle(connection), {
    migrationsFolder: path.join(ROOT, 'drizzle'),
  });
  console.log('Migrations are up to date.');
} catch (error) {
  console.error('Migration failed:', error);
  process.exitCode = 1;
} finally {
  await connection.end();
}
