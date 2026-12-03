import 'server-only';

import { and, eq, lt, sql } from 'drizzle-orm';
import { headers } from 'next/headers';

import { db } from '@/db/client';
import { rateLimits } from '@/db/schema';

/* ==================================================================
 *  Rate limiting
 *  ------------------------------------------------------------------
 *  A fixed-window counter kept in MySQL.
 *
 *  Each caller gets a bucket name ("login:ip:1.2.3.4") and a window
 *  length. One row per bucket per window, incremented atomically by
 *  INSERT ... ON DUPLICATE KEY UPDATE, so two requests arriving at the
 *  same instant can never both read "0" and both write "1".
 *
 *  Why a fixed window and not a sliding one: a fixed window is one
 *  statement and one row. Its known weakness is that someone can spend
 *  their whole allowance at the end of one window and again at the
 *  start of the next, so a 5-per-15-minutes limit tolerates 10 in a
 *  burst across the boundary. For stopping password spraying and form
 *  spam that is fine, and it is worth far more than the sliding-window
 *  version nobody can debug.
 *
 *  FAILURE BEHAVIOUR IS DELIBERATE AND DIFFERS BY CALLER. If the
 *  database is unreachable this cannot count, and it must then choose
 *  between letting everything through (fail open) or blocking
 *  everything (fail closed). `check` fails OPEN by default, because a
 *  database wobble must not stop customers ordering. Login passes
 *  failClosed: true - if we cannot count password attempts, we do not
 *  accept passwords.
 * ================================================================== */

export type RateLimitResult = {
  ok: boolean;
  /** How many of the allowance are gone. */
  used: number;
  limit: number;
  /** Seconds until the window resets. */
  retryAfter: number;
};

type CheckOptions = {
  /** Identifies who is being counted, e.g. "contact:ip:1.2.3.4". */
  bucket: string;
  /** Requests permitted per window. */
  limit: number;
  /** Window length in seconds. */
  windowSeconds: number;
  /** Block instead of allowing when the counter itself fails. */
  failClosed?: boolean;
};

/** Start of the fixed window this moment falls in. */
function windowStart(now: Date, windowSeconds: number): Date {
  const ms = windowSeconds * 1000;
  return new Date(Math.floor(now.getTime() / ms) * ms);
}

export async function check({
  bucket,
  limit,
  windowSeconds,
  failClosed = false,
}: CheckOptions): Promise<RateLimitResult> {
  const now = new Date();
  const start = windowStart(now, windowSeconds);
  const expiresAt = new Date(start.getTime() + windowSeconds * 1000);
  const retryAfter = Math.max(
    1,
    Math.ceil((expiresAt.getTime() - now.getTime()) / 1000),
  );

  try {
    /* One statement: insert the counter at 1, or add 1 to the existing
     * one. MySQL serialises this on the primary key, so concurrent
     * requests queue rather than overwrite each other. */
    await db
      .insert(rateLimits)
      .values({ bucket, windowStart: start, hits: 1, expiresAt })
      .onDuplicateKeyUpdate({
        set: { hits: sql`${rateLimits.hits} + 1` },
      });

    const [row] = await db
      .select({ hits: rateLimits.hits })
      .from(rateLimits)
      .where(
        and(eq(rateLimits.bucket, bucket), eq(rateLimits.windowStart, start)),
      )
      .limit(1);

    const used = row?.hits ?? 1;
    return { ok: used <= limit, used, limit, retryAfter };
  } catch {
    // Could not count. See the note at the top of this file.
    return {
      ok: !failClosed,
      used: failClosed ? limit + 1 : 0,
      limit,
      retryAfter,
    };
  }
}

/**
 * The caller's IP address.
 *
 * Behind Hostinger the socket address is a proxy, so the real client
 * is the FIRST entry of x-forwarded-for. Later entries are added by
 * intermediaries and the whole header is client-settable on a direct
 * connection, which is why this is only ever used for rate limiting -
 * never for authentication or authorisation.
 */
export async function clientIp(): Promise<string> {
  const h = await headers();
  const forwarded = h.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first.slice(0, 45);
  }
  return h.get('x-real-ip')?.slice(0, 45) ?? 'unknown';
}

/** Removes windows that have already closed. Called by the maintenance job. */
export async function purgeExpiredRateLimits(): Promise<number> {
  const result = await db
    .delete(rateLimits)
    .where(lt(rateLimits.expiresAt, new Date()));
  return Number((result as unknown as { affectedRows?: number }).affectedRows ?? 0);
}

/* ------------------------------------------------------------------
 *  The limits themselves, in one place so they can be read as a
 *  policy rather than hunted for across the codebase.
 * ------------------------------------------------------------------ */

export const LIMITS = {
  /** Per IP. Account lockout is separate and stricter. */
  login: { limit: 10, windowSeconds: 15 * 60 },
  /** Generous: a real customer may legitimately retry a failed order. */
  checkout: { limit: 12, windowSeconds: 10 * 60 },
  contact: { limit: 5, windowSeconds: 10 * 60 },
  newsletter: { limit: 5, windowSeconds: 10 * 60 },
  /** Typing in the search box fires one of these every 180ms. */
  search: { limit: 60, windowSeconds: 60 },
  /* Photograph import. Sized for the job - a catalogue of eighteen
   * pieces with five photographs each is ninety requests, and being
   * refused at request thirty with half a shop illustrated is worse
   * than no limit at all. Still bounded, because the endpoint writes
   * files to disk and a leaked secret should not be able to fill it. */
  photoImport: { limit: 150, windowSeconds: 10 * 60 },
} as const;
