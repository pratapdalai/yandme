import Image from 'next/image';
import Link from 'next/link';

import type { ProductView } from '@/db/queries/catalogue';
import { discountPercent, formatPrice } from '@/lib/format';

type ProductCardProps = {
  product: ProductView;
  /** Tells next/image how wide the card renders, per breakpoint. */
  sizes?: string;
  /** Load the first row eagerly; everything else lazily. */
  priority?: boolean;
};

const DEFAULT_SIZES =
  '(min-width: 1280px) 22vw, (min-width: 768px) 30vw, 50vw';

export function ProductCard({
  product,
  sizes = DEFAULT_SIZES,
  priority = false,
}: ProductCardProps) {
  const [front, back] = product.images;
  const off = product.compareAtPricePaise
    ? discountPercent(product.pricePaise, product.compareAtPricePaise)
    : 0;

  const inStockSizes = product.variants.filter((variant) => variant.inStock);
  const lowStock =
    product.inStock && inStockSizes.length > 0 && inStockSizes.length <= 2;

  return (
    <article className="group">
      <Link href={`/product/${product.slug}`} className="block">
        <div className="media media-zoom aspect-[3/4] w-full">
          {front && (
            <Image
              src={front.src}
              alt={front.alt}
              fill
              sizes={sizes}
              priority={priority}
              className={`object-cover ${back ? 'group-hover:opacity-0' : ''} ${
                !product.inStock ? 'opacity-75' : ''
              }`}
            />
          )}

          {/* Second shot, revealed on hover */}
          {back && (
            <Image
              src={back.src}
              alt=""
              aria-hidden="true"
              fill
              sizes={sizes}
              loading="lazy"
              className="object-cover opacity-0 transition-opacity duration-700 ease-[var(--ease-luxe)] group-hover:opacity-100"
            />
          )}

          {/* Labels */}
          <div className="pointer-events-none absolute left-0 top-0 flex flex-col items-start gap-1 p-2.5">
            {off > 0 && product.inStock && (
              <span className="eyebrow bg-sienna px-2 py-1 text-[0.5625rem] text-porcelain">
                {off}% off
              </span>
            )}
            {product.badge && product.inStock && off === 0 && (
              <span className="eyebrow bg-porcelain/95 px-2 py-1 text-[0.5625rem] text-ink">
                {product.badge}
              </span>
            )}
          </div>

          {!product.inStock ? (
            <span className="eyebrow absolute bottom-2.5 left-2.5 bg-ink/90 px-2 py-1 text-[0.5625rem] text-porcelain">
              Sold out
            </span>
          ) : (
            lowStock && (
              <span className="eyebrow absolute bottom-2.5 left-2.5 bg-porcelain/95 px-2 py-1 text-[0.5625rem] text-sienna-dark">
                Only {inStockSizes.length} size
                {inStockSizes.length === 1 ? '' : 's'} left
              </span>
            )
          )}
        </div>

        <div className="pt-3">
          <h3 className="text-[0.9375rem] font-normal leading-snug text-ink">
            {product.name}
          </h3>

          <p className="mt-1 flex items-baseline gap-2">
            <span
              className={`text-[0.9375rem] ${off > 0 ? 'text-sienna' : 'text-ink'}`}
            >
              {formatPrice(product.pricePaise)}
            </span>
            {product.compareAtPricePaise && (
              <span className="text-[0.8125rem] text-stone line-through">
                {formatPrice(product.compareAtPricePaise)}
              </span>
            )}
          </p>

          {/* The sizes you can actually buy - the question every shopper
              asks before clicking through. */}
          <p className="mt-2 flex flex-wrap gap-1.5" aria-label="Available sizes">
            {product.variants.map((variant) => (
              <span
                key={variant.sku}
                className={`inline-block border px-1.5 py-0.5 text-[0.625rem] leading-none ${
                  variant.inStock
                    ? 'border-line text-graphite'
                    : 'border-line/50 text-stone/60 line-through'
                }`}
              >
                {variant.size}
              </span>
            ))}
          </p>

          <p className="mt-1.5 text-[0.6875rem] text-stone">
            {product.colour}
            {product.madeToOrder && ' · made to order'}
          </p>
        </div>
      </Link>
    </article>
  );
}
