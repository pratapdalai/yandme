'use server';

import { eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';

import { db } from '@/db/client';
import { adminSessions, adminUsers, auditLog } from '@/db/schema';
import { getSessionUser } from '@/lib/admin-session';
import { generatePassword, hashPassword } from '@/lib/password';
import { can } from '@/lib/permissions';

export type TeamState = {
  error?: string;
  ok?: string;
  /** Shown once, never stored in readable form. */
  password?: string;
  email?: string;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Add someone to the team and hand back a one-time password. */
export async function createTeamMember(
  _previous: TeamState,
  formData: FormData,
): Promise<TeamState> {
  const user = await getSessionUser();
  if (!user) return { error: 'Your session has expired. Sign in again.' };
  if (!can(user, 'team:manage')) {
    return { error: 'Only an owner can manage the team.' };
  }

  const email = String(formData.get('email') ?? '')
    .trim()
    .toLowerCase();
  const name = String(formData.get('name') ?? '').trim().slice(0, 120);
  const role = formData.get('role') === 'owner' ? 'owner' : 'staff';

  if (!EMAIL_RE.test(email)) {
    return { error: 'That email address does not look right.' };
  }
  if (name.length < 2) return { error: 'Please give them a name.' };

  const existing = await db
    .select({ id: adminUsers.id, deletedAt: adminUsers.deletedAt })
    .from(adminUsers)
    .where(eq(adminUsers.email, email))
    .limit(1);

  if (existing[0] && !existing[0].deletedAt) {
    return { error: 'Someone already uses that email address.' };
  }

  const password = generatePassword(16);
  const passwordHash = await hashPassword(password);
  const now = new Date();

  if (existing[0]) {
    // Re-activating someone who was removed before.
    await db
      .update(adminUsers)
      .set({
        name,
        role,
        passwordHash,
        failedAttempts: 0,
        lockedUntil: null,
        deletedAt: null,
        updatedAt: now,
      })
      .where(eq(adminUsers.id, existing[0].id));
  } else {
    await db.insert(adminUsers).values({
      email,
      name,
      role,
      passwordHash,
      createdAt: now,
      updatedAt: now,
    });
  }

  await db.insert(auditLog).values({
    actorId: user.id,
    actorEmail: user.email,
    action: 'team_member_added',
    entityType: 'admin_user',
    entityId: email,
    diff: { role },
    createdAt: now,
  });

  revalidatePath('/admin/team');

  return {
    ok: `${name} can now sign in.`,
    password,
    email,
  };
}

/** Issue a new password, which also signs them out everywhere. */
export async function resetTeamPassword(
  _previous: TeamState,
  formData: FormData,
): Promise<TeamState> {
  const user = await getSessionUser();
  if (!user) return { error: 'Your session has expired. Sign in again.' };
  if (!can(user, 'team:manage')) {
    return { error: 'Only an owner can manage the team.' };
  }

  const id = Number(formData.get('id'));
  if (!Number.isInteger(id)) return { error: 'Unknown account.' };

  const rows = await db
    .select({ id: adminUsers.id, email: adminUsers.email, name: adminUsers.name })
    .from(adminUsers)
    .where(eq(adminUsers.id, id))
    .limit(1);
  const member = rows[0];
  if (!member) return { error: 'That account no longer exists.' };

  const password = generatePassword(16);
  const now = new Date();

  await db
    .update(adminUsers)
    .set({
      passwordHash: await hashPassword(password),
      failedAttempts: 0,
      lockedUntil: null,
      updatedAt: now,
    })
    .where(eq(adminUsers.id, id));

  /* A reset must end every existing session. Otherwise whoever
   * prompted the reset keeps the access it was meant to take away. */
  await db.delete(adminSessions).where(eq(adminSessions.userId, id));

  await db.insert(auditLog).values({
    actorId: user.id,
    actorEmail: user.email,
    action: 'team_password_reset',
    entityType: 'admin_user',
    entityId: String(id),
    createdAt: now,
  });

  revalidatePath('/admin/team');

  return {
    ok: `New password for ${member.name}. They have been signed out everywhere.`,
    password,
    email: member.email,
  };
}

/** Remove someone's access. */
export async function removeTeamMember(
  _previous: TeamState,
  formData: FormData,
): Promise<TeamState> {
  const user = await getSessionUser();
  if (!user) return { error: 'Your session has expired. Sign in again.' };
  if (!can(user, 'team:manage')) {
    return { error: 'Only an owner can manage the team.' };
  }

  const id = Number(formData.get('id'));
  if (!Number.isInteger(id)) return { error: 'Unknown account.' };

  // Locking yourself out of your own shop is not a recoverable mistake
  // from inside the shop.
  if (id === user.id) {
    return { error: 'You cannot remove your own account.' };
  }

  const owners = await db
    .select({ id: adminUsers.id })
    .from(adminUsers)
    .where(eq(adminUsers.role, 'owner'));

  const target = await db
    .select({ id: adminUsers.id, role: adminUsers.role, name: adminUsers.name })
    .from(adminUsers)
    .where(eq(adminUsers.id, id))
    .limit(1);

  const member = target[0];
  if (!member) return { error: 'That account no longer exists.' };

  if (member.role === 'owner' && owners.length <= 1) {
    return { error: 'There has to be at least one owner.' };
  }

  const now = new Date();

  /* Soft delete, so the audit trail still has a name against past
   * actions. Sessions go immediately. */
  await db
    .update(adminUsers)
    .set({ deletedAt: now, updatedAt: now })
    .where(eq(adminUsers.id, id));
  await db.delete(adminSessions).where(eq(adminSessions.userId, id));

  await db.insert(auditLog).values({
    actorId: user.id,
    actorEmail: user.email,
    action: 'team_member_removed',
    entityType: 'admin_user',
    entityId: String(id),
    createdAt: now,
  });

  revalidatePath('/admin/team');
  return { ok: `${member.name} no longer has access.` };
}
