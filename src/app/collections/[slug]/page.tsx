import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import { JsonLd } from '@/components/seo/JsonLd';
import { CollectionSwitcher } from '@/components/shop/CollectionSwitcher';
import { EmptyCollection } from '@/components/shop/EmptyCollection';
import { ShopBrowser } from '@/components/shop/ShopBrowser';
import { PageHeader } from '@/components/ui/PageHeader';
import {
  getAvailableSizes,
  getFeaturedProducts,
  getCategories,
  getCategory,
  getCategorySlugs,
  getProductsByCategory,
} from '@/db/queries/catalogue';
import { breadcrumbJsonLd, itemListJsonLd } from '@/lib/seo';
import { site } from '@/config/site';
import { getSettings } from '@/lib/settings';

type Params = { slug: string };

export const revalidate = 300;

/** One page per collection, built ahead of time and refreshed by ISR. */
export async function generateStaticParams(): Promise<Params[]> {
  const slugs = await getCategorySlugs();
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { slug } = await params;
  const category = await getCategory(slug);
  if (!category) return {};

  const title = category.title;
  const description = `${category.blurb} Shop ${category.label.toLowerCase()} by ${site.name}, made in small batches in India and ordered on WhatsApp.`;

  return {
    title,
    description,
    alternates: { canonical: `/collections/${category.id}` },
    openGraph: {
      title: `${title} — ${site.name}`,
      description,
      url: `/collections/${category.id}`,
      images: [{ url: category.image, width: 1400, height: 1750, alt: title }],
    },
  };
}

export default async function CollectionPage({
  params,
}: {
  params: Promise<Params>;
}) {
  const { slug } = await params;
  const category = await getCategory(slug);
  if (!category) notFound();

  const [items, categories, availableSizes, settings, featured] =
    await Promise.all([
      getProductsByCategory(category.id),
      getCategories(),
      getAvailableSizes(),
      getSettings(),
      /* Backed by the same cached getProducts() the line above uses,
       * so this is a filter over data already in hand. */
      getFeaturedProducts(8),
    ]);
  const path = `/collections/${category.id}`;

  return (
    <>
      <PageHeader
        eyebrow="The collection"
        title={category.title}
        lede={category.blurb}
        crumbs={[
          { name: 'Shop', path: '/shop' },
          { name: category.label, path },
        ]}
        meta={
          <CollectionSwitcher categories={categories} activeId={category.id} />
        }
        /* No seal. It was on occasion wear and drapes, where the
         * hand-finishing is the point - but the header already puts
         * the collection arches on the right-hand side, and a 104px
         * disc dropped on top of them covered the last one at 1280px
         * and floated outside the content column at 1920. The shop
         * header carries no stamp and reads better for it. */
        compact
      />

      {items.length === 0 ? (
        <EmptyCollection
          category={category}
          whatsappNumber={settings.whatsappNumber}
          brandName={settings.brandName}
        />
      ) : (
        <Suspense fallback={null}>
          <ShopBrowser
            products={items}
            categories={categories}
            availableSizes={availableSizes}
            /* From the whole catalogue, not from `items`: a
               three-piece collection has nothing left over to
               suggest. */
            alsoLike={featured}
            lockedCategory={category.id}
            breakLook={settings.lookbook.looks[1] ?? settings.lookbook.looks[0] ?? null}
          />
        </Suspense>
      )}


      <JsonLd data={itemListJsonLd(items, `${site.name} — ${category.title}`)} />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: 'Shop', path: '/shop' },
          { name: category.label, path },
        ])}
      />
    </>
  );
}
