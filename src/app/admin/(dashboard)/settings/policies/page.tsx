import Link from 'next/link';
import { redirect } from 'next/navigation';

import { getSessionUser } from '@/lib/admin-session';
import { can } from '@/lib/permissions';
import { getSettings } from '@/lib/settings';

export const metadata = { title: 'Policies' };

export default async function PoliciesSettings() {
  const user = await getSessionUser();
  if (!can(user, 'team:manage')) redirect('/admin');

  const { policies } = await getSettings();

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[2rem]">Policies</h1>
          <p className="mt-1 max-w-[60ch] text-[0.8125rem] text-stone">
            The three pages a customer is held to. Their web addresses are
            fixed, because the footer links to them and an invoice cites
            them &mdash; the wording is yours.
          </p>
        </div>
        <Link href="/admin/settings" className="link-sweep text-[0.8125rem]">
          Back to settings
        </Link>
      </div>

      <p className="mt-6 max-w-[60ch] border border-line/70 bg-bone/40 px-4 py-3 text-[0.8125rem] leading-relaxed text-graphite">
        These are the terms you can be held to. Have someone qualified read
        the privacy and terms pages before you rely on them, and change the
        &ldquo;last updated&rdquo; date whenever you change the wording
        &mdash; a customer disputing an order will look at it.
      </p>

      <nav aria-label="Policies" className="mt-8 space-y-2">
        {policies.map((policy) => (
          <Link
            key={policy.slug}
            href={`/admin/settings/policies/${policy.slug}`}
            className="flex min-h-11 flex-wrap items-center justify-between gap-3 border border-line/70 bg-porcelain px-4 py-3 hover:bg-bone/50"
          >
            <span className="min-w-0">
              <span className="block text-[0.9375rem] text-graphite">
                {policy.title}
              </span>
              <span className="block text-[0.75rem] text-stone">
                /policies/{policy.slug} &middot; {policy.blocks.length}{' '}
                {policy.blocks.length === 1 ? 'section' : 'sections'} &middot;
                updated {policy.updated}
              </span>
            </span>
            <span aria-hidden="true" className="eyebrow text-sienna">
              Edit
            </span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
