'use server';

import { eq } from 'drizzle-orm';
import { redirect } from 'next/navigation';

import { db } from '@/db/client';
import { adminUsers, auditLog } from '@/db/schema';
import {
  createPendingSession,
  createSession,
  clearPendingSession,
  getPendingUserId,
  promotePendingSession,
  purgeExpiredSessions,
} from '@/lib/admin-session';
import { verifyChallenge } from '@/lib/two-factor';
import { hashPassword, needsRehash, verifyPassword } from '@/lib/password';
import { LIMITS, check, clientIp } from '@/lib/rate-limit';

/* Lock an account after this many consecutive failures. */
const MAX_FAILED = 8;
const LOCK_MINUTES = 15;

export type LoginState = {
  error?: string;
  /** The password was right; the six-digit code is now wanted. */
  needsCode?: boolean;
};

/**
 * Sign in.
 *
 * Every failure returns the same message. Telling an attacker that an
 * address exists but the password was wrong hands them half the answer.
 */
export async function login(
  _previous: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const email = String(formData.get('email') ?? '')
    .trim()
    .toLowerCase();
  const password = String(formData.get('password') ?? '');
  const next = String(formData.get('next') ?? '/admin');

  const GENERIC = { error: 'That email and password do not match.' };

  if (!email || !password) return GENERIC;

  /* Per-IP, on top of the per-account lockout below.
   *
   * Account lockout alone leaves two holes: one attacker can try the
   * same two passwords against a thousand addresses without ever
   * tripping it, and anyone who knows your email can lock you out of
   * your own shop on purpose. Counting by source closes the first and
   * takes the pressure off the second.
   *
   * failClosed: if the counter cannot be read we refuse logins rather
   * than accept an uncounted number of password attempts. Everything
   * customer-facing fails the other way.
   */
  const ip = await clientIp();
  const gate = await check({
    bucket: `login:ip:${ip}`,
    ...LIMITS.login,
    failClosed: true,
  });
  if (!gate.ok) {
    return {
      error: `Too many sign-in attempts. Try again in ${Math.ceil(
        gate.retryAfter / 60,
      )} minutes.`,
    };
  }

  const rows = await db
    .select()
    .from(adminUsers)
    .where(eq(adminUsers.email, email))
    .limit(1);

  const user = rows[0];

  if (!user || user.deletedAt) {
    // Spend roughly the same time as a real verification would, so the
    // response time does not reveal whether the account exists.
    await verifyPassword(password, 'scrypt$32768$8$2$AAAA$AAAA');
    return GENERIC;
  }

  if (user.lockedUntil && user.lockedUntil > new Date()) {
    return {
      error: `Too many attempts. Try again after ${LOCK_MINUTES} minutes.`,
    };
  }

  const ok = await verifyPassword(password, user.passwordHash);

  if (!ok) {
    const failed = user.failedAttempts + 1;
    await db
      .update(adminUsers)
      .set({
        failedAttempts: failed,
        lockedUntil:
          failed >= MAX_FAILED
            ? new Date(Date.now() + LOCK_MINUTES * 60 * 1000)
            : null,
        updatedAt: new Date(),
      })
      .where(eq(adminUsers.id, user.id));

    await db.insert(auditLog).values({
      actorId: user.id,
      actorEmail: user.email,
      action: 'login_failed',
      entityType: 'admin_user',
      entityId: String(user.id),
      createdAt: new Date(),
    });

    return GENERIC;
  }

  /* Success. Upgrade the stored hash if the parameters have moved on
   * since it was written - this is the only moment we hold the
   * plaintext to be able to do it. */
  const updates: Record<string, unknown> = {
    failedAttempts: 0,
    lockedUntil: null,
    lastLoginAt: new Date(),
    updatedAt: new Date(),
  };
  if (needsRehash(user.passwordHash)) {
    updates.passwordHash = await hashPassword(password);
  }
  await db.update(adminUsers).set(updates).where(eq(adminUsers.id, user.id));

  await db.insert(auditLog).values({
    actorId: user.id,
    actorEmail: user.email,
    action: 'login',
    entityType: 'admin_user',
    entityId: String(user.id),
    createdAt: new Date(),
  });

  await purgeExpiredSessions();

  /* Second factor, if this account has one.
   *
   * No session is issued here - only a pending one, which
   * getSessionUser refuses. Someone who has the password but not the
   * phone therefore holds a cookie that opens nothing. */
  if (user.totpEnabledAt) {
    await createPendingSession(user.id);
    return { needsCode: true };
  }

  await createSession(user.id);

  // Only ever redirect within this site - never to an absolute URL.
  redirect(safeNext(next));
}

/** Never redirect off-site, whatever the form said. */
function safeNext(next: string): string {
  return next.startsWith('/') && !next.startsWith('//') ? next : '/admin';
}

/* ==================================================================
 *  Step two: the six-digit code
 * ================================================================== */

export async function submitCode(
  _previous: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const code = String(formData.get('code') ?? '').trim().slice(0, 64);
  const next = String(formData.get('next') ?? '/admin').trim().slice(0, 512);

  const userId = await getPendingUserId();
  if (!userId) {
    return {
      error: 'That took too long. Please sign in again.',
    };
  }

  /* Counted per account, not per IP: the attacker here already has
   * the password and a pending cookie, so the question is how many
   * guesses they get at six digits. Ten, then the challenge is over
   * and they start from the password again.
   *
   * failClosed, like the password step - we do not accept uncounted
   * guesses at a second factor. */
  const gate = await check({
    bucket: `totp:user:${userId}`,
    limit: 10,
    windowSeconds: 15 * 60,
    failClosed: true,
  });
  if (!gate.ok) {
    await clearPendingSession();
    return { error: 'Too many attempts. Please sign in again.' };
  }

  const result = await verifyChallenge(userId, code);

  const [user] = await db
    .select({ id: adminUsers.id, email: adminUsers.email })
    .from(adminUsers)
    .where(eq(adminUsers.id, userId))
    .limit(1);

  if (!result.ok) {
    await db.insert(auditLog).values({
      actorId: userId,
      actorEmail: user?.email ?? '',
      action: 'login_2fa_failed',
      entityType: 'admin_user',
      entityId: String(userId),
      createdAt: new Date(),
    });
    return {
      needsCode: true,
      error: 'That code is not right. Try the next one from your app.',
    };
  }

  await db.insert(auditLog).values({
    actorId: userId,
    actorEmail: user?.email ?? '',
    action: result.usedRecoveryCode ? 'login_2fa_recovery' : 'login_2fa',
    entityType: 'admin_user',
    entityId: String(userId),
    createdAt: new Date(),
  });

  await promotePendingSession(userId);
  redirect(safeNext(next));
}
