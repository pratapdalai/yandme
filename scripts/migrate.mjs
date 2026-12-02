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
 *  ALSO RUNS ON EVERY DEPLOY, as the `prebuild` script in package.json.
 *  npm runs prebuild before build without being asked, so Hostinger's
 *  build command stays `npm run build` and the migration lands before
 *  `next build` queries anything.
 *
 *  That ordering is the whole point. A column added to the Drizzle
 *  schema appears in every SELECT against that table immediately -
 *  src/db/queries/catalogue.ts selects the table object, which expands
 *  to all of its columns - so a schema change deployed ahead of its
 *  migration fails the build with "Unknown column". Running the
 *  migration first makes that impossible rather than merely unlikely.
 *
 *  Applying is safe to repeat: drizzle records what it has run in
 *  __drizzle_migrations and skips it next time. A failure exits
 *  non-zero, which fails the build, which means nothing is published
 *  over a database that did not migrate.
 *
 *  ONE THING THIS DOES NOT PROTECT YOU FROM. A destructive migration -
 *  a DROP COLUMN, a narrowed type - now applies by itself, with no
 *  backup taken and no chance to look at it first. If the build then
 *  fails, the database is ahead of the code still serving the site.
 *  Additive migrations are fine either way; anything that removes or
 *  rewrites data should be taken out of /drizzle, applied by hand
 *  against a fresh export, and only then committed.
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

/* Connecting is its own try/catch, and not because of tidiness: this
 * is now the first thing that happens on a deploy, so an unreachable
 * database is reported to whoever reads the build log. Unwrapped, the
 * top-level await threw ECONNREFUSED as a raw stack trace, which says
 * the same thing in the least useful possible way. `target` carries
 * host, port and database but never the password. */
let connection;
try {
  connection = await mysql.createConnection({
    ...settings,
    timezone: 'Z',
    multipleStatements: true,
    ssl: process.env.DATABASE_SSL === 'true' ? {} : undefined,
  });
} catch (error) {
  console.error(
    [
      `Could not reach the database at ${target}`,
      `  ${error.code ?? error.message}`,
      '',
      '  This runs as `prebuild`, so the build stops here instead of',
      '  publishing code against a database that has not migrated.',
      '  On Hostinger, check DATABASE_URL (or DB_HOST / DB_NAME /',
      '  DB_USER / DB_PASSWORD) under Environment variables, and',
      '  DATABASE_SSL=true if the connection crosses the network.',
    ].join('\n'),
  );
  process.exit(1);
}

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
