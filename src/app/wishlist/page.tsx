import type { Metadata } from 'next';

import { PageHeader } from '@/components/ui/PageHeader';
import { Section } from '@/components/ui/Section';
import {
  BestsellerRow,
  pickBestsellers,
} from '@/components/shop/BestsellerRow';
import { getProducts } from '@/db/queries/catalogue';

import { WishlistGrid } from './WishlistGrid';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'Saved pieces',
  // Nothing here is the same for two visitors, so there is nothing
  // useful for a crawler to index.
  robots: { index: false, follow: true },
};

export default async function WishlistPage() {
  const products = await getProducts();
  /* Chosen on the server, passed down: the grid is a client component
   * because the saved list lives in this browser, and the catalogue
   * is not something to ship to it twice. */
  const bestsellers = pickBestsellers(products);

  return (
    <>
      <PageHeader
        eyebrow="Your list"
        title="Saved"
        accent="pieces"
        lede="Kept in this browser, so you can come back to them. Saving does not hold stock — message us if something is close to selling out."
        crumbs={[{ name: 'Saved', path: '/wishlist' }]}
        compact
      />

      <Section tone="light" as="div">
        <div className="shell py-14">
          <WishlistGrid
            products={products}
            empty={<BestsellerRow products={bestsellers} />}
          />
        </div>
      </Section>
    </>
  );
}
