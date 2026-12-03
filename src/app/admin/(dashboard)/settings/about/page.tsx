import Link from 'next/link';
import { redirect } from 'next/navigation';

import { getSessionUser } from '@/lib/admin-session';
import { can } from '@/lib/permissions';
import { getSettings } from '@/lib/settings';
import { MAX_UPLOAD_BYTES } from '@/lib/uploads';

import { AboutForm } from './AboutForm';

export const metadata = { title: 'The story page' };

export default async function AboutSettings() {
  const user = await getSessionUser();
  if (!can(user, 'team:manage')) redirect('/admin');

  const { about } = await getSettings();

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[2rem]">The story page</h1>
          <p className="mt-1 max-w-[56ch] text-[0.8125rem] text-stone">
            Every word and both photographs on{' '}
            <Link href="/about" className="link-sweep">
              yandm.in/about
            </Link>
            . Changes show on the site as soon as you save.
          </p>
        </div>
        <Link href="/admin/settings" className="link-sweep text-[0.8125rem]">
          Back to settings
        </Link>
      </div>

      <AboutForm about={about} maxBytes={MAX_UPLOAD_BYTES} />
    </div>
  );
}
