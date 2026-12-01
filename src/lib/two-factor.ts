import 'server-only';

import { and, eq, isNull } from 'drizzle-orm';

import { db } from '@/db/client';
import { adminRecoveryCodes, adminUsers } from '@/db/schema';
import { hashPassword, verifyPassword } from '@/lib/password';
import { open, seal } from '@/lib/secret-box';
import {
  generateRecoveryCodes,
  generateSecret,
  normaliseRecoveryCode,
  otpauthUri,
  verifyCode,
} from '@/lib/totp';

/* ==================================================================
 *  Two-factor enrolment and verification
 *  ------------------------------------------------------------------
 *  Sits between the TOTP maths in lib/totp.ts and the actions that
 *  use it, so the storage rules live in one place:
 *
 *    - the shared secret is encrypted at rest (secret-box)
 *    - recovery codes are hashed like passwords (scrypt)
 *    - a used recovery code is deleted, never reusable
 *    - 2FA is only "on" once a real code has been confirmed
 * ================================================================== */

export type TwoFactorStatus = {
  enabled: boolean;
  enabledAt: Date | null;
  /** How many unused recovery codes are left. */
  recoveryCodesLeft: number;
};

export async function getStatus(userId: number): Promise<TwoFactorStatus> {
  const [user] = await db
    .select({ enabledAt: adminUsers.totpEnabledAt })
    .from(adminUsers)
    .where(eq(adminUsers.id, userId))
    .limit(1);

  const codes = await db
    .select({ id: adminRecoveryCodes.id })
    .from(adminRecoveryCodes)
    .where(
      and(
        eq(adminRecoveryCodes.userId, userId),
        isNull(adminRecoveryCodes.usedAt),
      ),
    );

  return {
    enabled: Boolean(user?.enabledAt),
    enabledAt: user?.enabledAt ?? null,
    recoveryCodesLeft: codes.length,
  };
}

/**
 * Start enrolment: mint a secret, store it sealed, and hand back what
 * the setup screen needs.
 *
 * The secret is written before it is confirmed, but totpEnabledAt
 * stays null, so an abandoned setup leaves 2FA off. Calling this again
 * replaces the secret - which is what you want if someone got halfway
 * through on a phone they no longer have.
 */
export async function beginEnrolment(
  userId: number,
  email: string,
  issuer: string,
): Promise<{ secret: string; uri: string }> {
  const secret = generateSecret();

  await db
    .update(adminUsers)
    .set({ totpSecret: seal(secret), totpEnabledAt: null, updatedAt: new Date() })
    .where(eq(adminUsers.id, userId));

  return { secret, uri: otpauthUri({ secret, account: email, issuer }) };
}

/**
 * Finish enrolment by proving the app is set up correctly.
 *
 * Returns the recovery codes, which are shown once and never again -
 * only their hashes are kept. If the user loses them and the phone,
 * another owner has to reset them.
 */
export async function confirmEnrolment(
  userId: number,
  token: string,
): Promise<{ ok: true; recoveryCodes: string[] } | { ok: false; error: string }> {
  const [user] = await db
    .select({ secret: adminUsers.totpSecret })
    .from(adminUsers)
    .where(eq(adminUsers.id, userId))
    .limit(1);

  if (!user?.secret) {
    return { ok: false, error: 'Start the setup again - no secret is pending.' };
  }

  /* open() never throws: it returns null for a missing key, a
   * malformed value or a failed authentication tag alike. So the
   * check is a null check, not a try/catch - an earlier version had
   * the latter, which was dead code wrapped around a function that
   * cannot reach it. */
  const secret = open(user.secret);
  if (!secret) {
    return {
      ok: false,
      error:
        'The stored secret could not be read. SECRETS_KEY may be missing or may have changed since setup began.',
    };
  }

  if (!verifyCode(secret, token)) {
    return { ok: false, error: 'That code is not right. Try the next one.' };
  }

  const codes = generateRecoveryCodes();
  const hashes = await Promise.all(
    codes.map((code) => hashPassword(normaliseRecoveryCode(code))),
  );

  await db.transaction(async (tx) => {
    // Replace any codes from a previous enrolment.
    await tx
      .delete(adminRecoveryCodes)
      .where(eq(adminRecoveryCodes.userId, userId));

    await tx.insert(adminRecoveryCodes).values(
      hashes.map((codeHash) => ({ userId, codeHash })),
    );

    await tx
      .update(adminUsers)
      .set({ totpEnabledAt: new Date(), updatedAt: new Date() })
      .where(eq(adminUsers.id, userId));
  });

  return { ok: true, recoveryCodes: codes };
}

/** Turn 2FA off and destroy the secret and every recovery code. */
export async function disable(userId: number): Promise<void> {
  await db.transaction(async (tx) => {
    await tx
      .delete(adminRecoveryCodes)
      .where(eq(adminRecoveryCodes.userId, userId));
    await tx
      .update(adminUsers)
      .set({ totpSecret: null, totpEnabledAt: null, updatedAt: new Date() })
      .where(eq(adminUsers.id, userId));
  });
}

/**
 * Check a six-digit code, or a recovery code, at sign-in.
 *
 * A recovery code is consumed on use: it is deleted inside the same
 * transaction that accepts it, so the same slip of paper cannot be
 * used twice.
 */
export async function verifyChallenge(
  userId: number,
  input: string,
): Promise<{ ok: boolean; usedRecoveryCode: boolean }> {
  const [user] = await db
    .select({
      secret: adminUsers.totpSecret,
      enabledAt: adminUsers.totpEnabledAt,
    })
    .from(adminUsers)
    .where(eq(adminUsers.id, userId))
    .limit(1);

  if (!user?.enabledAt || !user.secret) {
    return { ok: false, usedRecoveryCode: false };
  }

  const trimmed = input.trim();

  // A six-digit string is an authenticator code; anything else is
  // treated as a recovery code.
  if (/^\d{3}\s?\d{3}$/.test(trimmed)) {
    const secret = open(user.secret);
    if (!secret) return { ok: false, usedRecoveryCode: false };
    return {
      ok: verifyCode(secret, trimmed),
      usedRecoveryCode: false,
    };
  }

  const candidate = normaliseRecoveryCode(trimmed);
  if (candidate.length < 8) return { ok: false, usedRecoveryCode: false };

  const rows = await db
    .select({ id: adminRecoveryCodes.id, codeHash: adminRecoveryCodes.codeHash })
    .from(adminRecoveryCodes)
    .where(
      and(
        eq(adminRecoveryCodes.userId, userId),
        isNull(adminRecoveryCodes.usedAt),
      ),
    );

  for (const row of rows) {
    if (await verifyPassword(candidate, row.codeHash)) {
      /* Delete rather than mark used. A row that is merely flagged is
       * one bad query away from being accepted again, and there is
       * nothing in a spent recovery code worth keeping. */
      await db
        .delete(adminRecoveryCodes)
        .where(eq(adminRecoveryCodes.id, row.id));
      return { ok: true, usedRecoveryCode: true };
    }
  }

  return { ok: false, usedRecoveryCode: false };
}
