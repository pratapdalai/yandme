import Link from 'next/link';
import { redirect } from 'next/navigation';

import { getSessionUser } from '@/lib/admin-session';
import { can } from '@/lib/permissions';
import { getSettings } from '@/lib/settings';
import { MAX_UPLOAD_BYTES } from '@/lib/uploads';

import { HomeForm } from './HomeForm';

export const metadata = { title: 'The home page' };

export default async function HomeSettings() {
  const user = await getSessionUser();
  if (!can(user, 'team:manage')) redirect('/admin');

  const { home } = await getSettings();

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[2rem]">The home page</h1>
          <p className="mt-1 max-w-[56ch] text-[0.8125rem] text-stone">
            The hero at the top and the story block below it. The shop rails
            between them follow the catalogue, and change when you change a
            piece.
          </p>
        </div>
        <Link href="/admin/settings" className="link-sweep text-[0.8125rem]">
          Back to settings
        </Link>
      </div>

      <HomeForm home={home} maxBytes={MAX_UPLOAD_BYTES} />
    </div>
  );
}
