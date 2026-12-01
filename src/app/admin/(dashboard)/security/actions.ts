'use server';

import { revalidatePath } from 'next/cache';

import { db } from '@/db/client';
import { auditLog } from '@/db/schema';
import { getSessionUser } from '@/lib/admin-session';
import { site } from '@/config/site';
import { hasSecretsKey } from '@/lib/secret-box';
import {
  beginEnrolment,
  confirmEnrolment,
  disable as disableTwoFactor,
} from '@/lib/two-factor';

/* ==================================================================
 *  Two-factor setup actions
 *  ------------------------------------------------------------------
 *  Every one of these re-reads the session itself. The dashboard
 *  layout already checks you are signed in, but a server action is a
 *  POST endpoint like any other - it can be called directly, and a
 *  check that only happens in a layout is a check that only happens
 *  when someone follows the links.
 *
 *  All of them act on YOUR OWN account only. There is deliberately no
 *  way here to change another user's second factor: that is a
 *  recovery path, and recovery paths are where account takeovers
 *  live. If someone loses their phone and their recovery codes, an
 *  owner removes the account and makes a new one.
 * ================================================================== */

export type SecurityState = {
  error?: string;
  /** Shown once, never retrievable afterwards. */
  recoveryCodes?: string[];
  secret?: string;
  uri?: string;
  done?: string;
};

export async function startSetup(): Promise<SecurityState> {
  const user = await getSessionUser();
  if (!user) return { error: 'Please sign in again.' };

  if (!hasSecretsKey()) {
    return {
      error:
        'SECRETS_KEY is not set on the server, so the authenticator secret ' +
        'cannot be stored safely. Set it and try again.',
    };
  }

  const { secret, uri } = await beginEnrolment(user.id, user.email, site.name);
  return { secret, uri };
}

export async function confirmSetup(
  _previous: SecurityState,
  formData: FormData,
): Promise<SecurityState> {
  const user = await getSessionUser();
  if (!user) return { error: 'Please sign in again.' };

  const code = String(formData.get('code') ?? '').trim().slice(0, 16);
  const result = await confirmEnrolment(user.id, code);

  if (!result.ok) {
    // Hand the setup screen back its secret so the QR stays on screen.
    return {
      error: result.error,
      secret: String(formData.get('secret') ?? '') || undefined,
      uri: String(formData.get('uri') ?? '') || undefined,
    };
  }

  await db.insert(auditLog).values({
    actorId: user.id,
    actorEmail: user.email,
    action: '2fa_enabled',
    entityType: 'admin_user',
    entityId: String(user.id),
    createdAt: new Date(),
  });

  revalidatePath('/admin/security');
  return { recoveryCodes: result.recoveryCodes };
}

export async function turnOff(
  _previous: SecurityState,
  formData: FormData,
): Promise<SecurityState> {
  const user = await getSessionUser();
  if (!user) return { error: 'Please sign in again.' };

  /* Typing the word is the whole guard. Turning off the second factor
   * is a one-click downgrade of the account's security otherwise, and
   * it is exactly what someone would do first with a borrowed
   * session. */
  if (String(formData.get('confirm') ?? '').trim().toLowerCase() !== 'turn off') {
    return { error: 'Type "turn off" to confirm.' };
  }

  await disableTwoFactor(user.id);

  await db.insert(auditLog).values({
    actorId: user.id,
    actorEmail: user.email,
    action: '2fa_disabled',
    entityType: 'admin_user',
    entityId: String(user.id),
    createdAt: new Date(),
  });

  revalidatePath('/admin/security');
  return { done: 'Two-factor authentication is off.' };
}
