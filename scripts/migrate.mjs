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

/** DATABASE_URL, or the separate DB_* variables Hostinger hands you. */
function connectionSettings() {
  const url = process.env.DATABASE_URL;
  if (url) {
    const parsed = new URL(url);
    return {
      host: parsed.hostname,
      port: parsed.port ? Number(parsed.port) : 3306,
      user: decodeURIComponent(parsed.username),
      password: decodeURIComponent(parsed.password),
      database: parsed.pathname.replace(/^\//, ''),
    };
  }
  const host = process.env.DB_HOST;
  const database = process.env.DB_NAME;
  const user = process.env.DB_USER;
  if (host && database && user) {
    return {
      host,
      port: Number(process.env.DB_PORT || 3306),
      user,
      password: process.env.DB_PASSWORD ?? '',
      database,
    };
  }
  return null;
}

const settings = connectionSettings();
if (!settings) {
  console.error(
    [
      'No database configuration found.',
      '  Set DATABASE_URL, or DB_HOST / DB_PORT / DB_NAME / DB_USER / DB_PASSWORD.',
      '  Locally this reads .env.local.',
    ].join('\n'),
  );
  process.exit(1);
}

const target = `${settings.host}:${settings.port}/${settings.database}`;

const connection = await mysql.createConnection({
  ...settings,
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
