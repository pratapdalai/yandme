import { asc, isNull } from 'drizzle-orm';
import { redirect } from 'next/navigation';

import { db } from '@/db/client';
import { adminUsers } from '@/db/schema';
import { getSessionUser } from '@/lib/admin-session';
import { can, ROLE_DESCRIPTION, ROLE_LABEL } from '@/lib/permissions';
import { TeamManager } from './TeamManager';

export const metadata = { title: 'Team' };

const IST = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Kolkata',
});

export default async function AdminTeam() {
  const user = await getSessionUser();
  // The nav hides this page from staff, but a hidden link is not a
  // check - someone can still type the URL.
  if (!user || !can(user, 'team:manage')) redirect('/admin');

  const members = await db
    .select({
      id: adminUsers.id,
      email: adminUsers.email,
      name: adminUsers.name,
      role: adminUsers.role,
      lastLoginAt: adminUsers.lastLoginAt,
      lockedUntil: adminUsers.lockedUntil,
      createdAt: adminUsers.createdAt,
    })
    .from(adminUsers)
    .where(isNull(adminUsers.deletedAt))
    .orderBy(asc(adminUsers.createdAt));

  return (
    <div className="max-w-3xl">
      <h1 className="font-display text-[2rem]">Team</h1>
      <p className="mt-1 text-[0.8125rem] text-stone">
        Everyone signs in at the same place. What they can do depends on their
        role.
      </p>

      <dl className="mt-6 grid gap-4 border-y border-line/60 py-5 sm:grid-cols-2">
        {(['owner', 'staff'] as const).map((role) => (
          <div key={role}>
            <dt className="eyebrow text-sienna">{ROLE_LABEL[role]}</dt>
            <dd className="mt-1.5 text-[0.8125rem] leading-relaxed text-graphite">
              {ROLE_DESCRIPTION[role]}
            </dd>
          </div>
        ))}
      </dl>

      <TeamManager
        currentUserId={user.id}
        members={members.map((member) => ({
          id: member.id,
          email: member.email,
          name: member.name,
          role: member.role,
          lastLogin: member.lastLoginAt ? IST.format(member.lastLoginAt) : null,
          locked: Boolean(
            member.lockedUntil && member.lockedUntil > new Date(),
          ),
          added: IST.format(member.createdAt),
        }))}
      />
    </div>
  );
}
