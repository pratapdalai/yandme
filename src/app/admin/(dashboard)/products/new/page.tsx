import Link from 'next/link';
import { redirect } from 'next/navigation';
import { asc } from 'drizzle-orm';

import { db } from '@/db/client';
import { categories, products } from '@/db/schema';
import { getSessionUser } from '@/lib/admin-session';
import { can } from '@/lib/permissions';
import { categoryCode, suggestSku } from '@/lib/product-authoring';

import { NewProductForm } from './NewProductForm';

export const metadata = { title: 'Add a piece' };

export default async function NewProduct() {
  /* The layout already resolved a session, but this page is reachable
   * by URL and the form it renders is an owner's tool. Checking here
   * keeps a member of staff from seeing fields the action would
   * refuse anyway. */
  const user = await getSessionUser();
  if (!can(user, 'product:create')) redirect('/admin/products');

  const [collections, existing] = await Promise.all([
    db
      .select({
        id: categories.id,
        slug: categories.slug,
        label: categories.label,
      })
      .from(categories)
      .orderBy(asc(categories.position)),
    db
      .select({ categoryId: products.categoryId, sku: products.sku })
      .from(products),
  ]);

  /* Each collection carries the next free style code, worked out from
   * the ones it already holds. The form swaps the suggestion as the
   * collection changes, so the field is filled before it is read
   * rather than being another thing to remember. */
  const options = collections.map((collection) => ({
    id: collection.id,
    label: collection.label,
    suggestedSku: suggestSku(
      categoryCode(collection.slug),
      existing
        .filter((row) => row.categoryId === collection.id)
        .map((row) => row.sku),
    ),
  }));

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[2rem]">Add a piece</h1>
          <p className="mt-1 max-w-[52ch] text-[0.8125rem] text-stone">
            This creates the piece and a size for each one you tick, with
            stock to match. Photographs come next, on the page this opens
            when you save.
          </p>
        </div>
        <Link href="/admin/products" className="link-sweep text-[0.8125rem]">
          Back to products
        </Link>
      </div>

      {options.length === 0 ? (
        <p className="mt-10 border border-line/70 bg-bone/40 px-4 py-3 text-[0.8125rem] text-graphite">
          There are no collections to put a piece in yet.
        </p>
      ) : (
        <NewProductForm collections={options} />
      )}
    </div>
  );
}
