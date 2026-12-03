import Link from 'next/link';
import { redirect } from 'next/navigation';
import { asc, isNull } from 'drizzle-orm';

import { db } from '@/db/client';
import { products } from '@/db/schema';
import { getSessionUser } from '@/lib/admin-session';
import { can } from '@/lib/permissions';
import { getSettings } from '@/lib/settings';
import { MAX_UPLOAD_BYTES } from '@/lib/uploads';

import { LookbookForm } from './LookbookForm';

export const metadata = { title: 'The lookbook' };

export default async function LookbookSettings() {
  const user = await getSessionUser();
  if (!can(user, 'team:manage')) redirect('/admin');

  const [{ lookbook }, pieces] = await Promise.all([
    getSettings(),
    /* The live catalogue, so a plate is linked by picking a piece
     * rather than by typing a handle that may not exist. */
    db
      .select({ handle: products.handle, title: products.title })
      .from(products)
      .where(isNull(products.deletedAt))
      .orderBy(asc(products.title)),
  ]);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[2rem]">The lookbook</h1>
          <p className="mt-1 max-w-[56ch] text-[0.8125rem] text-stone">
            The plates on{' '}
            <Link href="/lookbook" className="link-sweep">
              yandm.in/lookbook
            </Link>
            , the three shown on the home page, the tile in the middle of the
            shop grid, and the Instagram strip. All from here.
          </p>
        </div>
        <Link href="/admin/settings" className="link-sweep text-[0.8125rem]">
          Back to settings
        </Link>
      </div>

      <LookbookForm
        lookbook={lookbook}
        pieces={pieces}
        maxBytes={MAX_UPLOAD_BYTES}
      />
    </div>
  );
}
