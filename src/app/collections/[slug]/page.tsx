import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import { JsonLd } from '@/components/seo/JsonLd';
import { ShopBrowser } from '@/components/shop/ShopBrowser';
import { PageHeader } from '@/components/ui/PageHeader';
import { TrustStrip } from '@/components/ui/TrustStrip';
import {
  getAvailableSizes,
  getCategories,
  getCategory,
  getCategorySlugs,
  getProductsByCategory,
} from '@/db/queries/catalogue';
import { breadcrumbJsonLd, itemListJsonLd } from '@/lib/seo';
import { site } from '@/config/site';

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

  const [items, categories, availableSizes] = await Promise.all([
    getProductsByCategory(category.id),
    getCategories(),
    getAvailableSizes(),
  ]);
  const path = `/collections/${category.id}`;

  return (
    <>
      <PageHeader
        eyebrow="Collection"
        title={category.title}
        lede={category.blurb}
        crumbs={[
          { name: 'Shop', path: '/shop' },
          { name: category.label, path },
        ]}
        compact
      />

      <Suspense fallback={null}>
        <ShopBrowser
          products={items}
          categories={categories}
          availableSizes={availableSizes}
          lockedCategory={category.id}
        />
      </Suspense>

      <TrustStrip />

      <JsonLd data={itemListJsonLd(items, `${site.name} - ${category.title}`)} />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: 'Shop', path: '/shop' },
          { name: category.label, path },
        ])}
      />
    </>
  );
}
