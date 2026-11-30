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
  '(min-width: 1280px) 24vw, (min-width: 768px) 32vw, 50vw';

export function ProductCard({
  product,
  sizes = DEFAULT_SIZES,
  priority = false,
}: ProductCardProps) {
  const [front, back] = product.images;
  const off = product.compareAtPricePaise
    ? discountPercent(product.pricePaise, product.compareAtPricePaise)
    : 0;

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
              className={`object-cover ${
                back ? 'group-hover:opacity-0' : ''
              } ${!product.inStock ? 'opacity-80' : ''}`}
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
          <div className="pointer-events-none absolute left-0 top-0 flex flex-col items-start gap-1 p-3">
            {product.badge && product.inStock && (
              <span className="eyebrow bg-porcelain/95 px-2.5 py-1.5 text-[0.625rem] text-ink">
                {product.badge}
              </span>
            )}
            {off > 0 && product.inStock && (
              <span className="eyebrow bg-sienna px-2.5 py-1.5 text-[0.625rem] text-porcelain">
                {off}% off
              </span>
            )}
          </div>

          {!product.inStock && (
            <span className="eyebrow absolute bottom-3 left-3 bg-ink/90 px-2.5 py-1.5 text-[0.625rem] text-porcelain">
              Sold out
            </span>
          )}
        </div>

        <div className="pt-4">
          <h3 className="font-display text-[1.125rem] leading-snug">
            {product.name}
          </h3>
          <p className="mt-0.5 text-[0.75rem] text-stone">
            {product.colour} &middot; {product.fabric}
          </p>
          <p className="mt-2 flex items-baseline gap-2 text-[0.875rem]">
            <span className={off > 0 ? 'text-sienna' : 'text-ink'}>
              {formatPrice(product.pricePaise)}
            </span>
            {product.compareAtPricePaise && (
              <span className="text-[0.8125rem] text-stone line-through">
                {formatPrice(product.compareAtPricePaise)}
              </span>
            )}
          </p>
        </div>
      </Link>
    </article>
  );
}
