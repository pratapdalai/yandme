import type { Metadata } from 'next';
import { Suspense } from 'react';

import { JsonLd } from '@/components/seo/JsonLd';
import { CollectionSwitcher } from '@/components/shop/CollectionSwitcher';
import { ShopBrowser } from '@/components/shop/ShopBrowser';
import { PageHeader } from '@/components/ui/PageHeader';
import {
  getAvailableSizes,
  getFeaturedProducts,
  getCategories,
  getProducts,
} from '@/db/queries/catalogue';
import { breadcrumbJsonLd, itemListJsonLd } from '@/lib/seo';
import { getSettings } from '@/lib/settings';

export const metadata: Metadata = {
  title: 'Shop all pieces',
  description:
    'The full You & Me collection — dresses, co-ord sets, kurta sets, sarees and occasion wear. Filter by category, size and price, and order on WhatsApp.',
  alternates: { canonical: '/shop' },
  openGraph: {
    title: 'Shop all pieces — You & Me',
    description:
      'The full You & Me collection. Filter by category, size and price, and order on WhatsApp.',
    url: '/shop',
  },
};

/* Rebuilt in the background every five minutes, and immediately when
 * an admin edit calls /api/revalidate. */
export const revalidate = 300;

export default async function ShopPage() {
  const [products, categories, availableSizes, featured, { lookbook }] =
    await Promise.all([
      getProducts(),
      getCategories(),
      getAvailableSizes(),
      getFeaturedProducts(8),
      getSettings(),
    ]);

  return (
    <>
      <PageHeader
        eyebrow="The collection"
        title="Every"
        accent="piece"
        lede="Cut in small batches and finished by hand in Bhubaneswar. Find your piece; we'll take care of the rest."
        crumbs={[{ name: 'Shop', path: '/shop' }]}
        meta={<CollectionSwitcher categories={categories} />}
        compact
      />

      {/* useSearchParams needs a boundary so the shell can still be static */}
      <Suspense fallback={<BrowserFallback />}>
        <ShopBrowser
          products={products}
          categories={categories}
          availableSizes={availableSizes}
          alsoLike={featured}
          /* The lookbook is edited in the admin now, and ShopBrowser
             is a client component, so the plate is handed over
             rather than imported. */
          breakLook={lookbook.looks[1] ?? lookbook.looks[0] ?? null}
        />
      </Suspense>


      <JsonLd data={itemListJsonLd(products, 'You & Me — all pieces')} />
      <JsonLd data={breadcrumbJsonLd([{ name: 'Shop', path: '/shop' }])} />
    </>
  );
}

function BrowserFallback() {
  return (
    <div className="shell pb-16">
      <div className="h-14 border-b border-line/70" />
      <div className="grid gap-10 pt-8 lg:grid-cols-[13rem_1fr] lg:gap-12">
        <div className="hidden lg:block" />
        <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:gap-x-6 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, index) => (
            <div key={index} className="animate-pulse">
              <div className="aspect-[3/4] bg-bone" />
              <div className="mt-4 h-4 w-2/3 bg-bone" />
              <div className="mt-2 h-3 w-1/3 bg-bone" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
