import { ProductCard } from '@/components/shop/ProductCard';
import type { ProductView } from '@/db/queries/catalogue';

/* ==================================================================
 *  BestsellerRow
 *  ------------------------------------------------------------------
 *  Four pieces under an empty box, so a dead end becomes a place to
 *  start.
 *
 *  Real pieces, in stock, chosen by the badge the admin sets - not a
 *  rank this component invented. If fewer than four carry it the row
 *  tops up from the featured list and then from whatever is in stock,
 *  in that order, because a row of three with a gap reads as something
 *  having failed to load.
 *
 *  No quick add. On an empty bag or an empty saved list the job is to
 *  get someone looking at a piece, and a size row on a 150px card is a
 *  second decision offered before the first one has been made.
 * ================================================================== */

/** In stock, bestsellers first, then featured, then the rest. */
export function pickBestsellers(
  products: ProductView[],
  limit = 4,
): ProductView[] {
  const inStock = products.filter((product) => product.inStock);
  const seen = new Set<string>();
  const out: ProductView[] = [];

  const take = (list: ProductView[]) => {
    for (const product of list) {
      if (out.length >= limit) return;
      if (seen.has(product.slug)) continue;
      seen.add(product.slug);
      out.push(product);
    }
  };

  take(inStock.filter((product) => product.badge === 'Bestseller'));
  take(inStock.filter((product) => product.featured));
  take(inStock);

  return out;
}

export function BestsellerRow({
  products,
  heading = 'Bestsellers',
}: {
  products: ProductView[];
  heading?: string;
}) {
  if (products.length === 0) return null;

  return (
    <div className="mt-14">
      <p className="eyebrow text-stone">{heading}</p>
      <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4 lg:gap-x-6">
        {products.map((product) => (
          <ProductCard
            key={product.slug}
            product={product}
            quickAdd={false}
            sizes="(min-width: 768px) 22vw, 50vw"
          />
        ))}
      </div>
    </div>
  );
}
