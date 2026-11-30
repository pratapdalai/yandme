'use server';

import { eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';

import { db } from '@/db/client';
import { enquiries } from '@/db/schema';
import { getSessionUser } from '@/lib/admin-session';
import { can } from '@/lib/permissions';

const STATUSES = ['new', 'replied', 'closed'] as const;

export async function setEnquiryStatus(formData: FormData) {
  // Server actions are public endpoints; re-check the session here.
  const user = await getSessionUser();
  if (!user || !can(user, 'enquiry:handle')) return;

  const id = Number(formData.get('id'));
  const status = String(formData.get('status'));
  if (!Number.isInteger(id) || !(STATUSES as readonly string[]).includes(status))
    return;

  await db
    .update(enquiries)
    .set({
      status: status as (typeof STATUSES)[number],
      handledAt: status === 'new' ? null : new Date(),
      handledBy: status === 'new' ? null : user.email,
    })
    .where(eq(enquiries.id, id));

  revalidatePath('/admin/enquiries');
  revalidatePath('/admin');
}
