import type { Metadata } from 'next';
import Link from 'next/link';

import { ProductCard } from '@/components/shop/ProductCard';
import { CloseIcon } from '@/components/ui/Icons';
import { ArchFrame } from '@/components/ui/ArchFrame';
import { EditorialHeading } from '@/components/ui/EditorialHeading';
import { PageHeader } from '@/components/ui/PageHeader';
import { getCategories, getProducts } from '@/db/queries/catalogue';
import { rankProducts } from '@/lib/search';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'Search',
  robots: { index: false, follow: true },
};

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const query = (q ?? '').trim().slice(0, 80);

  const [products, categories] = await Promise.all([
    getProducts(),
    getCategories(),
  ]);

  const results = rankProducts(products, query);

  /* Four to suggest when the match list is thin, minus anything
   * already shown - repeating a result underneath itself as a
   * "suggestion" is worse than showing nothing. */
  const shown = new Set(results.map((product) => product.slug));
  const alsoLike = products
    .filter((product) => product.featured && !shown.has(product.slug))
    .slice(0, 4);

  return (
    <>
      <PageHeader
        eyebrow="Search"
        title={query ? 'Results for' : 'Search the'}
        /* Curly quotes. Straight ones are a typewriter convention and
           the rest of this page is set in Cormorant. */
        accent={query ? `“${query}”` : 'collection'}
        crumbs={[{ name: 'Search', path: '/search' }]}
        meta={
          query
            ? `${results.length} ${results.length === 1 ? 'piece' : 'pieces'}`
            : undefined
        }
        compact
      >
        <form action="/search" role="search" className="max-w-2xl">
          <label htmlFor="q" className="sr-only">
            What are you looking for?
          </label>
          <div className="flex items-end gap-3">
            {/* The field and its clear button are one unit, so the
                button can be positioned against the FIELD.

                It was positioned against this row instead, at
                right-[6.25rem] - a hand-measured guess at the width of
                the Search button beside it. The button is px-7 around
                its own label, so it is nearer 118px plus a 12px gap:
                the cross was being drawn 30px inside it. A wrapper is
                the fix rather than a better guess, because the next
                change to the button's padding would move the cross
                again. */}
            <div className="relative flex-1">
              <input
                id="q"
                name="q"
                type="search"
                defaultValue={query}
                placeholder="What are you looking for?"
                autoComplete="off"
                className="field font-display w-full border-emerald-line pr-12 text-[1.375rem] placeholder:text-sage focus:border-gold sm:text-[1.75rem]"
              />
              {/* Our own clear button. globals.css strips WebKit's,
                  which is a blue-grey circled cross belonging to no
                  palette here. A link rather than a button so it
                  works with no JavaScript: /search with no query is
                  the empty state. Only rendered when there is
                  something to clear.

                  Inside the pr-12 the field already reserves, with
                  the full 44px tap area centred on the text. */}
              {query && (
                <Link
                  href="/search"
                  aria-label="Clear search"
                  className="tap absolute bottom-0 right-0 inline-flex items-center justify-center text-sage transition-colors duration-300 hover:text-gold focus-visible:text-gold"
                >
                  <CloseIcon className="h-4 w-4" />
                </Link>
              )}
            </div>
            <button type="submit" className="btn-primary tap px-7">
              Search
            </button>
          </div>
        </form>
      </PageHeader>

      <div className="shell py-12">

        {query && results.length === 0 && (
          <div className="border border-line/70 px-6 py-16 text-center">
            <p className="font-display text-[1.75rem]">Nothing matched that.</p>
            <p className="mx-auto mt-3 max-w-sm text-[0.875rem] leading-relaxed text-stone">
              Try a fabric, a colour or a category &mdash; or browse the
              collections below.
            </p>
            {/* Arch tiles rather than a list of words: if the search
                failed, the next useful thing is something to look at. */}
            <ul className="mx-auto mt-10 grid max-w-3xl grid-cols-2 gap-4 sm:grid-cols-5">
              {categories.map((category) => (
                <li key={category.id}>
                  <Link
                    href={`/collections/${category.id}`}
                    className="group block"
                  >
                    <ArchFrame
                      src={category.image}
                      alt=""
                      ratio="4 / 5"
                      sizes="(min-width: 640px) 18vw, 42vw"
                      lift
                    />
                    <span className="font-display mt-3 block text-[0.9375rem]">
                      {category.label}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Fewer than four matches stay in a three-column grid, so
            the cards are bigger and there is no empty fourth column
            at the end of the row. The "You may also like" row below
            already covers the same case. */}
        {results.length > 0 && (
          <div
            className={`grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:gap-x-6 ${
              results.length < 4 ? '' : 'xl:grid-cols-4'
            }`}
          >
            {results.map((product, index) => (
              <ProductCard
                key={product.slug}
                product={product}
                priority={index < 4}
                sizes="(min-width: 1280px) 22vw, (min-width: 768px) 30vw, 50vw"
              />
            ))}
          </div>
        )}

          {/* Fewer than four matches is a dead end dressed as a
              result: the grid looks broken and there is nothing to
              do next. The bestsellers go underneath rather than
              mixed in, so nobody mistakes them for matches.

              Only when there IS a query - an empty search already
              shows the collections below. */}
          {query && results.length > 0 && results.length < 4 && (
            <div className="mt-16">
              <EditorialHeading
                eyebrow="Most asked for"
                title="You may also"
                accent="like"
              />
              <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4 lg:gap-x-6">
                {alsoLike.map((product) => (
                  <ProductCard
                    key={product.slug}
                    product={product}
                    quickAdd={false}
                    sizes="(min-width: 768px) 22vw, 50vw"
                  />
                ))}
              </div>
            </div>
          )}
      </div>
    </>
  );
}
