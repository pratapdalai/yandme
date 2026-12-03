import Link from 'next/link';
import { redirect } from 'next/navigation';

import { getSessionUser } from '@/lib/admin-session';
import { can } from '@/lib/permissions';
import { getSettings } from '@/lib/settings';
import { MAX_UPLOAD_BYTES } from '@/lib/uploads';

import { ContactPageForm } from './ContactPageForm';

export const metadata = { title: 'The contact page' };

export default async function ContactSettings() {
  const user = await getSessionUser();
  if (!can(user, 'team:manage')) redirect('/admin');

  const { contact } = await getSettings();

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[2rem]">The contact page</h1>
          <p className="mt-1 max-w-[56ch] text-[0.8125rem] text-stone">
            The wording on{' '}
            <Link href="/contact" className="link-sweep">
              yandm.in/contact
            </Link>{' '}
            and the questions at the foot of it.
          </p>
        </div>
        <Link href="/admin/settings" className="link-sweep text-[0.8125rem]">
          Back to settings
        </Link>
      </div>

      <ContactPageForm contact={contact} maxBytes={MAX_UPLOAD_BYTES} />
    </div>
  );
}
