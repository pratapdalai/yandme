'use client';

import type { ReactNode } from 'react';

import Link from 'next/link';

import { ProductCard } from '@/components/shop/ProductCard';
import { useWishlist } from '@/components/shop/WishlistProvider';
import { ArrowRightIcon } from '@/components/ui/Icons';
import type { ProductView } from '@/db/queries/catalogue';

/* ==================================================================
 *  WishlistGrid
 *  ------------------------------------------------------------------
 *  The whole catalogue is passed in and filtered here, because the
 *  saved slugs only exist in this browser - the server has no idea
 *  what is on the list and cannot fetch just those products.
 *
 *  That is fine at this catalogue size. If it grows past a few
 *  hundred pieces, move the list server-side with customer accounts
 *  rather than shipping the catalogue to render a wishlist.
 *
 *  Order follows the saved list (most recently added first), not
 *  catalogue order.
 * ================================================================== */

export function WishlistGrid({
  products,
  empty,
}: {
  products: ProductView[];
  /** Shown instead of a dead end when nothing is saved. */
  empty?: ReactNode;
}) {
  const { slugs, ready } = useWishlist();

  const bySlug = new Map(products.map((product) => [product.slug, product]));
  const saved = slugs
    .map((slug) => bySlug.get(slug))
    .filter((product): product is ProductView => Boolean(product));

  // Nothing is claimed until the stored list has been read, otherwise
  // the page would say "Nothing saved yet" for a moment to someone who
  // has saved a dozen things.
  if (!ready) {
    return <div className="min-h-[40svh]" aria-hidden="true" />;
  }

  if (saved.length === 0) {
    return (
      <>
      <div className="border border-line/70 px-6 py-16 text-center">
        <p className="font-display text-[1.75rem]">Nothing saved yet.</p>
        <p className="mx-auto mt-3 max-w-sm text-[0.9375rem] leading-relaxed text-stone">
          Tap the heart on any piece to keep it here while you decide.
        </p>
        <Link href="/shop" className="btn-primary tap mt-8">
          Shop the collection
          <ArrowRightIcon className="btn-arrow h-3.5 w-3.5" />
        </Link>
      </div>
      {/* Somewhere to go, rather than a box and a full stop. The empty
          bag has had this; the empty saved list was the one dead end
          left on the site. */}
      {empty}
      </>
    );
  }

  return (
    <>
      <p className="text-[0.8125rem] text-stone" aria-live="polite">
        {saved.length} {saved.length === 1 ? 'piece' : 'pieces'} saved on this
        device
      </p>

      <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:gap-x-6 xl:grid-cols-4">
        {saved.map((product) => (
          <ProductCard
            key={product.slug}
            product={product}
            sizes="(min-width: 1280px) 20vw, (min-width: 768px) 32vw, 50vw"
          />
        ))}
      </div>
    </>
  );
}
