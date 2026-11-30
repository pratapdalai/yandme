'use server';

import { eq } from 'drizzle-orm';
import { redirect } from 'next/navigation';

import { db } from '@/db/client';
import { adminUsers, auditLog } from '@/db/schema';
import { createSession, purgeExpiredSessions } from '@/lib/admin-session';
import { hashPassword, needsRehash, verifyPassword } from '@/lib/password';

/* Lock an account after this many consecutive failures. */
const MAX_FAILED = 8;
const LOCK_MINUTES = 15;

export type LoginState = { error?: string };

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
  await createSession(user.id);

  // Only ever redirect within this site - never to an absolute URL.
  redirect(next.startsWith('/') && !next.startsWith('//') ? next : '/admin');
}
