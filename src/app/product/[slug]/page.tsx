import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { Accordion, AccordionList } from '@/components/product/Accordion';
import { ProductGallery } from '@/components/product/ProductGallery';
import { DiamondDivider } from '@/components/ui/Ornament';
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
    <div className="shell pb-28 pt-8 lg:pb-10 lg:pt-12">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb">
        <ol className="flex flex-wrap items-center gap-2 text-[0.8125rem] uppercase tracking-[0.18em] text-stone">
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
        {/* Imagery.

            Sticky from lg up, and the details column scrolls past it.
            It was the other way round, which is backwards whenever the
            right column is the taller of the two - and with four
            accordions under the buy block it always is. So the
            photograph left the screen first and the whole left half of
            a wide page was empty for everything below it. */}
        <div className="lg:sticky lg:top-[calc(var(--header-h)+1.5rem)] lg:self-start">
          <ProductGallery images={product.images} productName={product.name} />
        </div>

        {/* Details */}
        <div>
          {category && (
            <Link
              href={`/collections/${category.id}`}
              /* link-sweep-tap rather than the three utilities it
                 replaces: this box was already 44px, and that was
                 exactly what put its underline 12.5px below the
                 word. */
              className="eyebrow link-sweep link-sweep-tap text-sienna"
            >
              {category.label}
            </Link>
          )}

          <h1 className="display-lg font-display mt-4">{product.name}</h1>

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
                <span className="eyebrow bg-maroon px-2 py-1 text-[0.8125rem] text-white">
                  {off}% off
                </span>
              </>
            )}
          </div>
          <p className="mt-1 text-[0.8125rem] text-stone">
            Inclusive of all taxes. Shipping calculated on WhatsApp.
          </p>

          <DiamondDivider className="mt-6 text-sienna" />

          {/* Quick facts */}
          {/* border-b only. With border-y this sat directly under the
              diamond ornament above it, so the price was closed off
              twice in a row by two different marks. */}
          <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-3 border-b border-line/70 pb-5 text-[0.8125rem]">
            <div>
              <dt className="eyebrow text-stone">Colour</dt>
              <dd className="mt-1 text-graphite">{product.colour}</dd>
            </div>
            <div>
              <dt className="eyebrow text-stone">Fabric</dt>
              <dd className="mt-1 text-graphite">{product.fabric}</dd>
            </div>
            <div className="col-span-2">
              <dt className="eyebrow text-stone">Style code</dt>
              <dd className="mt-1 uppercase tracking-[0.16em] text-graphite">
                {product.sku}
              </dd>
            </div>
          </dl>

          {/* Lead time comes from the product, not from a blanket
           * promise - a made-to-order piece and a stocked one do not
           * ship on the same timetable. */}
          <p className="mt-4 text-[0.8125rem] text-stone">
            {product.madeToOrder
              ? 'Cut to order — dispatched in 10–14 working days.'
              : 'Dispatched in 3–5 working days.'}
          </p>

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
                className="link-quiet mt-3 inline-flex min-h-11 items-center text-[0.8125rem]"
              >
                Read the full policy
              </Link>
            </Accordion>
          </div>

        </div>
      </div>

      <RelatedProducts products={related} />

      <JsonLd data={productJsonLd(product)} />
      <JsonLd data={breadcrumbJsonLd(crumbs)} />
    </div>
  );
}
