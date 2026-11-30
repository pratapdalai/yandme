import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { Accordion, AccordionList } from '@/components/product/Accordion';
import { ProductGallery } from '@/components/product/ProductGallery';
import { ProductPurchase } from '@/components/product/ProductPurchase';
import { RelatedProducts } from '@/components/product/RelatedProducts';
import { JsonLd } from '@/components/seo/JsonLd';
import { ReturnIcon, ShieldIcon, TruckIcon } from '@/components/ui/Icons';
import { site } from '@/config/site';
import {
  getCategory,
  getProduct,
  getProductSlugs,
  getRelatedProducts,
} from '@/db/queries/catalogue';
import { discountPercent, formatPrice } from '@/lib/format';
import { breadcrumbJsonLd, productJsonLd } from '@/lib/seo';

type Params = { slug: string };

export const revalidate = 300;

/** Every product is pre-rendered at build time, then refreshed by ISR. */
export async function generateStaticParams(): Promise<Params[]> {
  const slugs = await getProductSlugs();
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) return {};

  const title = product.name;
  const description = `${product.summary} ${product.fabric}, ${formatPrice(
    product.pricePaise,
  )}. Order on WhatsApp from ${site.name}.`;

  return {
    title,
    description,
    alternates: { canonical: `/product/${product.slug}` },
    openGraph: {
      type: 'website',
      title: `${title} — ${site.name}`,
      description,
      url: `/product/${product.slug}`,
      images: product.images.slice(0, 1).map((image) => ({
        url: image.src,
        width: 1200,
        height: 1600,
        alt: image.alt,
      })),
    },
  };
}

export default async function ProductPage({
  params,
}: {
  params: Promise<Params>;
}) {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) notFound();

  const [category, related] = await Promise.all([
    product.category ? getCategory(product.category) : null,
    getRelatedProducts(product, 4),
  ]);
  const off = product.compareAtPricePaise
    ? discountPercent(product.pricePaise, product.compareAtPricePaise)
    : 0;

  const crumbs = [
    { name: 'Shop', path: '/shop' },
    ...(category
      ? [{ name: category.label, path: `/collections/${category.id}` }]
      : []),
    { name: product.name, path: `/product/${product.slug}` },
  ];

  return (
    <div className="shell pb-10 pt-8 lg:pt-12">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb">
        <ol className="flex flex-wrap items-center gap-2 text-[0.6875rem] uppercase tracking-[0.18em] text-stone">
          <li>
            <Link href="/" className="link-sweep">
              Home
            </Link>
          </li>
          {crumbs.map((crumb, index) => (
            <li key={crumb.path} className="flex items-center gap-2">
              <span aria-hidden="true" className="text-line">
                /
              </span>
              {index === crumbs.length - 1 ? (
                <span aria-current="page" className="truncate text-graphite">
                  {crumb.name}
                </span>
              ) : (
                <Link href={crumb.path} className="link-sweep">
                  {crumb.name}
                </Link>
              )}
            </li>
          ))}
        </ol>
      </nav>

      <div className="mt-8 grid gap-10 lg:mt-12 lg:grid-cols-[1.15fr_1fr] lg:gap-16 xl:gap-24">
        {/* Imagery */}
        <ProductGallery images={product.images} productName={product.name} />

        {/* Details */}
        <div className="lg:sticky lg:top-[calc(var(--header-h)+2rem)] lg:self-start">
          {category && (
            <Link
              href={`/collections/${category.id}`}
              className="eyebrow link-sweep text-sienna"
            >
              {category.label}
            </Link>
          )}

          <h1 className="display-sm font-display mt-4">{product.name}</h1>

          <p className="mt-3 text-[0.9375rem] leading-relaxed text-graphite">
            {product.summary}
          </p>

          <div className="mt-6 flex flex-wrap items-baseline gap-3">
            <p
              className={`text-[1.375rem] ${off > 0 ? 'text-sienna' : 'text-ink'}`}
            >
              {formatPrice(product.pricePaise)}
            </p>
            {product.compareAtPricePaise && (
              <>
                <p className="text-[1rem] text-stone line-through">
                  {formatPrice(product.compareAtPricePaise)}
                </p>
                <span className="eyebrow bg-sienna-tint px-2 py-1 text-[0.625rem] text-sienna-dark">
                  {off}% off
                </span>
              </>
            )}
          </div>
          <p className="mt-1 text-[0.75rem] text-stone">
            Inclusive of all taxes. Shipping calculated on WhatsApp.
          </p>

          {/* Quick facts */}
          <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-3 border-y border-line/70 py-5 text-[0.8125rem]">
            <div>
              <dt className="eyebrow text-stone">Colour</dt>
              <dd className="mt-1 text-graphite">{product.colour}</dd>
            </div>
            <div>
              <dt className="eyebrow text-stone">Fabric</dt>
              <dd className="mt-1 text-graphite">{product.fabric}</dd>
            </div>
          </dl>

          {product.madeToOrder && (
            <p className="mt-5 border border-sienna/30 bg-sienna-tint/60 px-4 py-3 text-[0.8125rem] leading-relaxed text-sienna-dark">
              Made to order. This piece is cut once you confirm &mdash; the
              timeline is in the details below.
            </p>
          )}

          {!product.inStock && (
            <p className="mt-5 border border-line bg-bone/60 px-4 py-3 text-[0.8125rem] leading-relaxed text-graphite">
              Between batches. Message us and we will tell you the moment it is
              back.
            </p>
          )}

          {/* Sizes + WhatsApp order */}
          <ProductPurchase product={product} />

          {/* What a buyer needs to know before committing */}
          <ul className="mt-8 space-y-3 border-y border-line/70 py-5">
            <li className="flex items-start gap-3">
              <TruckIcon className="mt-0.5 h-4 w-4 shrink-0 text-sienna" />
              <span className="text-[0.8125rem] leading-relaxed text-graphite">
                Free shipping over {formatPrice(300_000)} &middot; dispatched in
                3&ndash;5 working days
              </span>
            </li>
            <li className="flex items-start gap-3">
              <ReturnIcon className="mt-0.5 h-4 w-4 shrink-0 text-sienna" />
              <span className="text-[0.8125rem] leading-relaxed text-graphite">
                7-day returns and exchanges, picked up from you
              </span>
            </li>
            <li className="flex items-start gap-3">
              <ShieldIcon className="mt-0.5 h-4 w-4 shrink-0 text-sienna" />
              <span className="text-[0.8125rem] leading-relaxed text-graphite">
                Pay by UPI, card or net banking once we confirm on WhatsApp
              </span>
            </li>
          </ul>

          {/* The long read */}
          <div className="mt-10">
            <Accordion title="Description" defaultOpen>
              <p>{product.description}</p>
              {product.modelNote && (
                <p className="mt-3 text-stone">{product.modelNote}</p>
              )}
            </Accordion>

            <Accordion title="Details & fit">
              <AccordionList items={product.details} />
            </Accordion>

            <Accordion title="Fabric & care">
              <p className="mb-3">{product.fabric}</p>
              <AccordionList items={product.care} />
            </Accordion>

            <Accordion title="Shipping & returns">
              <p>
                Dispatched in 3&ndash;5 working days. Free shipping across India
                on orders above {formatPrice(300_000)}. Unworn pieces can be
                returned or exchanged within 7 days.
              </p>
              <Link
                href="/policies/shipping-returns"
                className="link-quiet mt-3 inline-block text-[0.8125rem]"
              >
                Read the full policy
              </Link>
            </Accordion>
          </div>

          <p className="mt-6 text-[0.75rem] text-stone">
            Style code {product.sku}
          </p>
        </div>
      </div>

      <RelatedProducts products={related} />

      <JsonLd data={productJsonLd(product)} />
      <JsonLd data={breadcrumbJsonLd(crumbs)} />
    </div>
  );
}
