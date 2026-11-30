import 'server-only';

import { drizzle, type MySql2Database } from 'drizzle-orm/mysql2';
import mysql from 'mysql2/promise';

import * as schema from './schema';

/* ==================================================================
 *  Database connection
 *  ------------------------------------------------------------------
 *  Shaped around Hostinger's Node.js hosting, where the app process is
 *  stopped when idle and started again on the next request:
 *
 *    - A small pool. Shared hosting caps concurrent connections, and
 *      one Next.js instance does not need many.
 *    - Keep-alive on, so a connection that has been sitting through a
 *      quiet spell is not handed to a query half dead.
 *    - Cached on globalThis so Next's dev-mode module reloading does
 *      not leak a new pool on every edit.
 * ================================================================== */

function parseDatabaseUrl(url: string) {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error(
      'DATABASE_URL is not a valid URL. Expected ' +
        'mysql://user:password@host:port/database',
    );
  }

  const database = parsed.pathname.replace(/^\//, '');
  if (!database) {
    throw new Error('DATABASE_URL is missing a database name.');
  }

  return {
    host: parsed.hostname,
    port: parsed.port ? Number(parsed.port) : 3306,
    user: decodeURIComponent(parsed.username),
    password: decodeURIComponent(parsed.password),
    database,
  };
}

/**
 * Connection details from either DATABASE_URL or the separate DB_*
 * variables.
 *
 * Hostinger's own guidance tells you to set DB_HOST, DB_PORT, DB_NAME,
 * DB_USER and DB_PASSWORD, and their database screen hands you exactly
 * those. Accepting both means following either set of instructions
 * works, instead of the app failing to connect for a reason that is
 * invisible from the panel.
 *
 * DATABASE_URL wins when both are present.
 */
function connectionSettings() {
  const url = process.env.DATABASE_URL?.trim();
  if (url) return parseDatabaseUrl(url);

  const host = process.env.DB_HOST?.trim();
  const database = process.env.DB_NAME?.trim();
  const user = process.env.DB_USER?.trim();

  if (host && database && user) {
    return {
      host,
      port: Number(process.env.DB_PORT?.trim() || 3306),
      user,
      password: process.env.DB_PASSWORD ?? '',
      database,
    };
  }

  throw new Error(
    'No database configuration found. Set DATABASE_URL ' +
      '(mysql://user:password@host:3306/database), or the separate ' +
      'DB_HOST, DB_PORT, DB_NAME, DB_USER and DB_PASSWORD variables. ' +
      'Locally, copy .env.example to .env.local.',
  );
}

function createPool(): mysql.Pool {
  return mysql.createPool({
    ...connectionSettings(),
    connectionLimit: Number(process.env.DATABASE_POOL_SIZE ?? 5),
    waitForConnections: true,
    queueLimit: 0,
    enableKeepAlive: true,
    keepAliveInitialDelay: 10_000,
    // Store and read everything in UTC. Formatting into IST happens at
    // the edge; mixing zones in the database is a bug factory.
    timezone: 'Z',
    charset: 'utf8mb4_unicode_ci',
    // Hostinger's MySQL may require TLS when reached over the network.
    ssl: process.env.DATABASE_SSL === 'true' ? {} : undefined,
  });
}

type DatabaseGlobal = typeof globalThis & {
  __yandmePool?: mysql.Pool;
  __yandmeDb?: MySql2Database<typeof schema>;
};

const globalForDb = globalThis as DatabaseGlobal;

export const pool: mysql.Pool = globalForDb.__yandmePool ?? createPool();

export const db: MySql2Database<typeof schema> =
  globalForDb.__yandmeDb ?? drizzle(pool, { schema, mode: 'default' });

if (process.env.NODE_ENV !== 'production') {
  globalForDb.__yandmePool = pool;
  globalForDb.__yandmeDb = db;
}

export { schema };
