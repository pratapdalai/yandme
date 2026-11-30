import type { Metadata } from 'next';
import Link from 'next/link';

import { ProductCard } from '@/components/shop/ProductCard';
import { PageHeader } from '@/components/ui/PageHeader';
import { getCategories, getProducts } from '@/db/queries/catalogue';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'Search',
  robots: { index: false, follow: true },
};

/** Match on anything a customer might reasonably type. */
function scoreProduct(
  product: Awaited<ReturnType<typeof getProducts>>[number],
  terms: string[],
): number {
  const haystacks: [string, number][] = [
    [product.name, 10],
    [product.colour, 5],
    [product.fabric, 4],
    [product.categoryLabel ?? '', 4],
    [product.summary, 2],
    [product.sku, 8],
    [product.description, 1],
    [product.sizes.join(' '), 3],
  ];

  let score = 0;
  for (const term of terms) {
    let hit = false;
    for (const [text, weight] of haystacks) {
      if (text.toLowerCase().includes(term)) {
        score += weight;
        hit = true;
      }
    }
    // Every word must appear somewhere, or it is not a match.
    if (!hit) return 0;
  }
  return score;
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const query = (q ?? '').trim().slice(0, 80);
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);

  const [products, categories] = await Promise.all([
    getProducts(),
    getCategories(),
  ]);

  const results = terms.length
    ? products
        .map((product) => ({ product, score: scoreProduct(product, terms) }))
        .filter((row) => row.score > 0)
        .sort((a, b) => b.score - a.score)
        .map((row) => row.product)
    : [];

  return (
    <>
      <PageHeader
        eyebrow="Search"
        title={query ? `"${query}"` : 'Search'}
        lede={
          query
            ? `${results.length} ${results.length === 1 ? 'piece' : 'pieces'} found.`
            : 'Search by name, fabric, colour or style code.'
        }
        crumbs={[{ name: 'Search', path: '/search' }]}
        compact
      />

      <div className="shell pb-24">
        <form action="/search" role="search" className="max-w-xl">
          <label htmlFor="q" className="field-label">
            What are you looking for?
          </label>
          <div className="flex items-end gap-3">
            <input
              id="q"
              name="q"
              type="search"
              defaultValue={query}
              placeholder="linen dress, chanderi, YM-DR-101…"
              autoComplete="off"
              className="field flex-1"
            />
            <button type="submit" className="btn btn-solid px-7">
              Search
            </button>
          </div>
        </form>

        {query && results.length === 0 && (
          <div className="mt-14 border border-line/70 px-6 py-16 text-center">
            <p className="font-display text-[1.5rem]">
              Nothing matched &ldquo;{query}&rdquo;
            </p>
            <p className="mx-auto mt-3 max-w-sm text-[0.875rem] leading-relaxed text-stone">
              Try a fabric, a colour or a category &mdash; or browse the
              collections below.
            </p>
            <ul className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
              {categories.map((category) => (
                <li key={category.id}>
                  <Link
                    href={`/collections/${category.id}`}
                    className="eyebrow link-sweep text-sienna"
                  >
                    {category.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}

        {results.length > 0 && (
          <div className="mt-12 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:gap-x-6 xl:grid-cols-4">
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
      </div>
    </>
  );
}
