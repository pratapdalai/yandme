import 'server-only';

import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { and, eq, gt, lt } from 'drizzle-orm';

import { db } from '@/db/client';
import { adminSessions, adminUsers } from '@/db/schema';

/* ==================================================================
 *  Admin sessions
 *  ------------------------------------------------------------------
 *  A random token in an httpOnly cookie; only its SHA-256 is stored.
 *  Reading the database therefore does not let anyone mint a cookie.
 *
 *  No JWTs: a database session can be revoked the moment it needs to
 *  be, which for a shop's back office matters more than saving a query.
 * ================================================================== */

export { SESSION_COOKIE } from '@/lib/admin-session.constants';
import {
  PENDING_COOKIE,
  SESSION_COOKIE,
} from '@/lib/admin-session.constants';

/* Two limits, because they answer different questions.
 *
 *  - ABSOLUTE: a session is dead seven days after it was created,
 *    however busy the account has been. This caps how long a stolen
 *    cookie is worth anything.
 *  - IDLE: a session is dead eight hours after its last use. This
 *    closes the laptop left open in a cafe.
 *
 * The absolute limit is enforced by expires_at, which is set once at
 * login and never extended. The idle one is checked on read. */
const SESSION_DAYS = 7;
const IDLE_HOURS = 8;

/** How long someone has to type the six digits before starting over. */
const CHALLENGE_MINUTES = 5;

/* lastSeenAt is only written when it is this stale, so a busy admin
 * does not cause a write per request. It also means the idle window
 * is accurate to within this much - five minutes of slack on an eight
 * hour limit, which is the right trade. */
const TOUCH_AFTER_MS = 5 * 60 * 1000;

const hashToken = (token: string) =>
  crypto.createHash('sha256').update(token).digest('hex');

export type SessionUser = {
  id: number;
  email: string;
  name: string;
  role: 'owner' | 'staff';
};

/** Issue a session and set the cookie. Call only after a verified login. */
export async function createSession(userId: number): Promise<void> {
  /* Rotate: whatever session this browser was holding is destroyed
   * before a new one is issued. Signing in should never leave a second
   * live session behind, and an attacker who managed to plant a cookie
   * value before login must not find it still valid afterwards. */
  await destroySession();

  const token = crypto.randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);

  await db.insert(adminSessions).values({
    tokenHash: hashToken(token),
    userId,
    expiresAt,
    lastSeenAt: new Date(),
    createdAt: new Date(),
  });

  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    // Allows http://localhost during development; always true in production.
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: expiresAt,
  });
}

/**
 * The signed-in admin, or null.
 *
 * Always resolved against the database - a cookie alone proves nothing,
 * because sessions can be revoked and accounts disabled.
 */
export async function getSessionUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const rows = await db
    .select({
      sessionId: adminSessions.id,
      lastSeenAt: adminSessions.lastSeenAt,
      id: adminUsers.id,
      email: adminUsers.email,
      name: adminUsers.name,
      role: adminUsers.role,
      deletedAt: adminUsers.deletedAt,
    })
    .from(adminSessions)
    .innerJoin(adminUsers, eq(adminUsers.id, adminSessions.userId))
    .where(
      and(
        eq(adminSessions.tokenHash, hashToken(token)),
        gt(adminSessions.expiresAt, new Date()),
        /* A session awaiting its six-digit code is not a session. The
         * cookie exists and the proxy will let it past, but nothing
         * behind this function will. */
        eq(adminSessions.pendingTotp, false),
      ),
    )
    .limit(1);

  const row = rows[0];
  if (!row || row.deletedAt) return null;

  /* Idle timeout. The row may still be inside its absolute expiry and
   * yet be too old to trust, so it is deleted rather than merely
   * ignored - otherwise it sits there until the absolute expiry and
   * any other check that only looks at expires_at would accept it. */
  const idleMs = Date.now() - row.lastSeenAt.getTime();
  if (idleMs > IDLE_HOURS * 60 * 60 * 1000) {
    await db
      .delete(adminSessions)
      .where(eq(adminSessions.id, row.sessionId));
    return null;
  }

  // Keep lastSeenAt roughly current without a write on every request.
  if (idleMs > TOUCH_AFTER_MS) {
    await db
      .update(adminSessions)
      .set({ lastSeenAt: new Date() })
      .where(eq(adminSessions.id, row.sessionId));
  }

  return { id: row.id, email: row.email, name: row.name, role: row.role };
}

/**
 * Issue a session that is not yet usable: the password was right, the
 * second factor has not been given.
 *
 * Short-lived on purpose - this is a few seconds of work for the
 * person doing it, and a window for anyone who is not.
 */
export async function createPendingSession(userId: number): Promise<void> {
  await destroySession();

  const token = crypto.randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + CHALLENGE_MINUTES * 60 * 1000);

  await db.insert(adminSessions).values({
    tokenHash: hashToken(token),
    userId,
    pendingTotp: true,
    expiresAt,
    lastSeenAt: new Date(),
    createdAt: new Date(),
  });

  const store = await cookies();
  store.set(PENDING_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: expiresAt,
  });
}

/** The user a pending session belongs to, or null. */
export async function getPendingUserId(): Promise<number | null> {
  const store = await cookies();
  const token = store.get(PENDING_COOKIE)?.value;
  if (!token) return null;

  const [row] = await db
    .select({ userId: adminSessions.userId })
    .from(adminSessions)
    .where(
      and(
        eq(adminSessions.tokenHash, hashToken(token)),
        gt(adminSessions.expiresAt, new Date()),
        eq(adminSessions.pendingTotp, true),
      ),
    )
    .limit(1);

  return row?.userId ?? null;
}

/**
 * Turn a pending session into a real one, once the code has checked
 * out.
 *
 * The token is replaced rather than the flag being flipped, so the
 * value that was sitting in the browser during the half-authenticated
 * window is dead afterwards.
 */
export async function promotePendingSession(userId: number): Promise<void> {
  const store = await cookies();
  const token = store.get(PENDING_COOKIE)?.value;

  // The half-authenticated token dies here, whatever happens next.
  if (token) {
    await db
      .delete(adminSessions)
      .where(eq(adminSessions.tokenHash, hashToken(token)));
  }
  store.delete(PENDING_COOKIE);

  await createSession(userId);
}

/** Abandon a half-finished login. */
export async function clearPendingSession(): Promise<void> {
  const store = await cookies();
  const token = store.get(PENDING_COOKIE)?.value;
  if (token) {
    await db
      .delete(adminSessions)
      .where(eq(adminSessions.tokenHash, hashToken(token)));
  }
  store.delete(PENDING_COOKIE);
}

/** Drop this session and clear the cookie. */
export async function destroySession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;

  if (token) {
    await db
      .delete(adminSessions)
      .where(eq(adminSessions.tokenHash, hashToken(token)));
  }
  store.delete(SESSION_COOKIE);
}

/** Sign a user out everywhere - used when a password changes. */
export async function destroyAllSessionsFor(userId: number): Promise<void> {
  await db.delete(adminSessions).where(eq(adminSessions.userId, userId));
}

/** Housekeeping, cheap enough to run on login. */
export async function purgeExpiredSessions(): Promise<void> {
  await db.delete(adminSessions).where(lt(adminSessions.expiresAt, new Date()));
}
