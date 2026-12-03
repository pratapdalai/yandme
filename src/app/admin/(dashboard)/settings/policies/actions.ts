'use server';

import { revalidatePath } from 'next/cache';

import { getSessionUser } from '@/lib/admin-session';
import { can } from '@/lib/permissions';
import {
  DEFAULT_SETTINGS,
  getSettings,
  saveSettings,
  type PolicyBlock,
  type PolicyContent,
} from '@/lib/settings';

import { MAX_BLOCKS } from './limits';

/* ==================================================================
 *  Editing a policy
 *  ------------------------------------------------------------------
 *  These are the pages a customer is held to and that an invoice
 *  cites. Two things are therefore NOT editable here, and both are
 *  deliberate:
 *
 *    - the SLUG. /policies/shipping-returns is linked from the
 *      footer, named on the invoice and quoted in the breach
 *      runbook. A slug someone could retype is a set of dead links.
 *    - which policies exist. The set comes from the defaults, and
 *      the array is rebuilt from those slugs on every save, so a
 *      stored row cannot introduce a fourth policy that the sitemap
 *      and the footer know nothing about.
 * ================================================================== */

export type PolicyState = { error?: string; ok?: string };

const text = (data: FormData, name: string, max: number) =>
  String(data.get(name) ?? '')
    .trim()
    .slice(0, max);

function lines(data: FormData, name: string, max: number, maxLength: number) {
  return String(data.get(name) ?? '')
    .split('\n')
    .map((line) => line.trim().slice(0, maxLength))
    .filter(Boolean)
    .slice(0, max);
}

export async function savePolicy(
  _previous: PolicyState,
  formData: FormData,
): Promise<PolicyState> {
  const user = await getSessionUser();
  if (!user) return { error: 'Your session has expired. Sign in again.' };
  if (!can(user, 'team:manage')) {
    return { error: 'Only an owner can change a policy.' };
  }

  const slug = text(formData, 'slug', 120);
  const known = DEFAULT_SETTINGS.policies.some((item) => item.slug === slug);
  if (!known) return { error: 'That is not one of the policy pages.' };

  const title = text(formData, 'title', 160);
  if (!title) return { error: 'The policy needs a title.' };

  const blocks: PolicyBlock[] = [];
  for (let i = 0; i < MAX_BLOCKS; i += 1) {
    const heading = text(formData, `blockHeading${i}`, 160);
    /* The heading is the anchor the contents list links to, so a
     * section without one cannot be reached and is dropped. */
    if (!heading) continue;

    blocks.push({
      heading,
      body: lines(formData, `blockBody${i}`, 20, 2000),
      list: lines(formData, `blockList${i}`, 20, 400),
    });
  }

  if (blocks.length === 0) {
    return { error: 'A policy needs at least one section with a heading.' };
  }

  const edited: PolicyContent = {
    slug,
    title,
    summary: text(formData, 'summary', 400),
    updated: text(formData, 'updated', 60),
    blocks,
  };

  const current = await getSettings();

  /* Rebuilt from the DEFAULT slugs rather than from what is stored,
   * so the set of policies is always exactly the three the footer,
   * the sitemap and the invoice expect. */
  const policies: PolicyContent[] = DEFAULT_SETTINGS.policies.map(
    (fallback) => {
      if (fallback.slug === slug) return edited;
      const live = current.policies.find(
        (item) => item.slug === fallback.slug,
      );
      return live ?? fallback;
    },
  );

  try {
    await saveSettings({ policies }, user.email);
  } catch (error) {
    console.error('[settings] saving a policy failed', error);
    return { error: 'Could not save that. Please try again.' };
  }

  revalidatePath(`/policies/${slug}`);
  revalidatePath('/admin/settings/policies');
  revalidatePath(`/admin/settings/policies/${slug}`);

  return { ok: 'Saved. The policy is updated.' };
}
