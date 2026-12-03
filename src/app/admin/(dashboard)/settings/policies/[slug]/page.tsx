import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import { getSessionUser } from '@/lib/admin-session';
import { can } from '@/lib/permissions';
import { getSettings } from '@/lib/settings';

import { PolicyForm } from './PolicyForm';

type Params = { slug: string };

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}) {
  const { slug } = await params;
  const { policies } = await getSettings();
  const policy = policies.find((item) => item.slug === slug);
  return { title: policy ? policy.title : 'Policy' };
}

export default async function EditPolicy({
  params,
}: {
  params: Promise<Params>;
}) {
  const user = await getSessionUser();
  if (!can(user, 'team:manage')) redirect('/admin');

  const { slug } = await params;
  const { policies } = await getSettings();
  const policy = policies.find((item) => item.slug === slug);
  if (!policy) notFound();

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[2rem]">{policy.title}</h1>
          <p className="mt-1 text-[0.8125rem] text-stone">
            <Link href={`/policies/${policy.slug}`} className="link-sweep">
              yandm.in/policies/{policy.slug}
            </Link>
          </p>
        </div>
        <Link
          href="/admin/settings/policies"
          className="link-sweep text-[0.8125rem]"
        >
          All policies
        </Link>
      </div>

      <PolicyForm policy={policy} />
    </div>
  );
}
