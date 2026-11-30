import Link from 'next/link';

import { getCategories } from '@/db/queries/catalogue';

export default async function NotFound() {
  const categories = await getCategories();

  return (
    <div className="shell flex min-h-[70svh] flex-col items-center justify-center py-24 text-center">
      <p className="eyebrow text-sienna">404</p>
      <h1 className="display-lg font-display mt-5">This page has moved on</h1>
      <p className="mt-5 max-w-md text-[0.9375rem] leading-relaxed text-graphite">
        The piece you were looking for may have sold out, or the link may be
        out of date. Everything we currently have is one tap away.
      </p>

      <div className="mt-9 flex flex-col gap-3 sm:flex-row">
        <Link href="/shop" className="btn btn-solid">
          Shop the collection
        </Link>
        <Link href="/contact" className="btn btn-outline">
          Ask us what happened
        </Link>
      </div>

      <ul className="mt-14 flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
        {categories.map((category) => (
          <li key={category.id}>
            <Link
              href={`/collections/${category.id}`}
              className="eyebrow link-sweep text-stone"
            >
              {category.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
