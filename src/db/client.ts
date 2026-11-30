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

function createPool(): mysql.Pool {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      'DATABASE_URL is not set. Copy .env.example to .env.local for local ' +
        'work, or set it in hPanel -> Environment variables.',
    );
  }

  return mysql.createPool({
    ...parseDatabaseUrl(url),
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
