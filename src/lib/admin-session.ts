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
import { SESSION_COOKIE } from '@/lib/admin-session.constants';

const SESSION_DAYS = 7;
/** Only write lastSeenAt if it is this stale, to avoid a write per request. */
const TOUCH_AFTER_MS = 60 * 60 * 1000;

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
      ),
    )
    .limit(1);

  const row = rows[0];
  if (!row || row.deletedAt) return null;

  // Keep lastSeenAt roughly current without a write on every request.
  if (Date.now() - row.lastSeenAt.getTime() > TOUCH_AFTER_MS) {
    await db
      .update(adminSessions)
      .set({ lastSeenAt: new Date() })
      .where(eq(adminSessions.id, row.sessionId));
  }

  return { id: row.id, email: row.email, name: row.name, role: row.role };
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
