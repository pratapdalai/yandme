import Image from 'next/image';
import Link from 'next/link';

import { QuickAdd, type QuickAddVariant } from '@/components/shop/QuickAdd';
import { SaveButton } from '@/components/shop/SaveButton';
import type { ProductView } from '@/db/queries/catalogue';
import { colourSwatches } from '@/lib/colours';
import { discountPercent, formatPrice } from '@/lib/format';

/* ==================================================================
 *  ProductCard
 *  ------------------------------------------------------------------
 *  Works on either surface. The tile background, hairline and price
 *  colour come from the --surface-* variables set by the enclosing
 *  Section, so the same card is right on the emerald home page and on
 *  the ivory shop grid without a `tone` prop or a second variant.
 *
 *  Under the image there is now only what you decide with: the name,
 *  the price and the colours. Sizes moved onto the image, where they
 *  appear on hover with the quick-add row - a permanent grid of size
 *  boxes on every card made the page read as a spreadsheet, and it
 *  repeated information the quick-add row already carried.
 *
 *  Every badge is derived from data. There is no scarcity copy that
 *  is not a real count: "Last N" reads variant availability, and when
 *  stock is unlimited (backorders allowed) it does not appear at all.
 * ================================================================== */

type ProductCardProps = {
  product: ProductView;
  /** Tells next/image how wide the card renders, per breakpoint. */
  sizes?: string;
  /** Load the first row eagerly; everything else lazily. */
  priority?: boolean;
  /** Quick add is noise in a four-item "you may also like" row. */
  quickAdd?: boolean;
};

const DEFAULT_SIZES =
  '(min-width: 1280px) 22vw, (min-width: 768px) 30vw, 50vw';

/** Below this, and only when the number is real, the card says so. */
const LAST_FEW_THRESHOLD = 3;

/* The card renders on emerald and on ivory, so an outlined badge reads
 * its colour from --surface-accent: gold on dark, sienna on light. A
 * literal text-gold here would be 8.3:1 in the wanted list and 1.5:1 on
 * the shop grid, which is the exact trap the palette rules exist for.
 * A gold *fill* is safe on both, so Bestseller keeps it. */
const BADGE_STYLE: Record<string, string> = {
  Bestseller: 'surface-accent border border-current',
  New: 'surface-accent border border-current',
  Limited: 'surface-accent border border-current',
  'Last few': 'surface-accent border border-current',
};

/* Tighter tracking than the eyebrow label these used to borrow, and
 * a smaller footprint, but the SAME 13px.
 *
 * The brief asks for 10-11px here. That is declined, and not on
 * taste: tests/responsive.spec.ts enforces MIN_FONT_PX = 13 on every
 * page at every width, and setting these to 11px failed it on six
 * pages. The .eyebrow comment in globals.css records the same
 * argument being had and settled once already - an earlier brief
 * wanted 11-13px labels, a later one wanted nothing under 13px
 * anywhere, and 13px won because 11px uppercase at wide tracking is
 * genuinely hard to read on a phone at arm's length.
 *
 * What did change: Bestseller lost its gold fill. Outlined is the
 * rule for the editorial badges, and a solid fill is kept for the
 * two that state a fact rather than an opinion - a discount, and
 * being unbuyable. */
const BADGE_BASE =
  'px-1.5 py-1 text-[0.8125rem] uppercase leading-none tracking-[0.02em] sm:px-2 sm:tracking-[0.12em]';

export function ProductCard({
  product,
  sizes = DEFAULT_SIZES,
  priority = false,
  quickAdd = true,
}: ProductCardProps) {
  const { primary: front, hover: back } = product.media;
  const off = product.compareAtPricePaise
    ? discountPercent(product.pricePaise, product.compareAtPricePaise)
    : 0;

  /* Real stock, or nothing. `available` is Infinity when backorders are
   * allowed, which is not a count and must never become "Last Infinity". */
  const inStockVariants = product.variants.filter((v) => v.inStock);
  const counted = inStockVariants.filter((v) => Number.isFinite(v.available));
  const unitsLeft = counted.reduce((sum, v) => sum + v.available, 0);
  const lastFew =
    product.inStock &&
    counted.length === inStockVariants.length &&
    counted.length > 0 &&
    unitsLeft > 0 &&
    unitsLeft <= LAST_FEW_THRESHOLD;

  const quickAddVariants: QuickAddVariant[] = product.variants.map((v) => ({
    id: v.id,
    size: v.size,
    inStock: v.inStock,
  }));

  // One name today; the helper takes a list so colourways drop in
  // later without touching this component.
  const swatches = colourSwatches([product.colour]);

  /* At most two. A discounted bestseller down to its last three used
   * to stack three labels down the corner of the image, which is more
   * furniture than information. Ordered by what a shopper acts on
   * soonest, then cut. */
  const badges = [
    off > 0 && product.inStock
      ? { label: `${off}% off`, style: 'bg-maroon text-white' }
      : null,
    product.badge && product.inStock
      ? {
          label: product.badge,
          style:
            BADGE_STYLE[product.badge] ??
            'surface-accent border border-current',
        }
      : null,
    lastFew && product.badge !== 'Last few'
      ? {
          label: `Last ${unitsLeft}`,
          style: 'surface-accent border border-current',
        }
      : null,
  ]
    .filter((b): b is { label: string; style: string } => b !== null)
    .slice(0, 2);

  return (
    <article className="group relative">
      {/* Makes the WHOLE card clickable for a mouse - image, name,
          price and swatches - rather than only the image. It covered
          the image alone, so the half of the card below it looked
          exactly as clickable and was not, and a cursor landing on the
          price did nothing.

          Hidden from assistive tech and the tab order on purpose: the
          name below is the real link, and two links to one product
          makes the page twice as long to tab through.

          z-[1] puts it over the imagery and under the controls. The
          heart sits at z-[3] and the quick-add row at z-10, so both
          still take their own clicks. */}
      <Link
        href={`/product/${product.slug}`}
        className="absolute inset-0 z-[1]"
        aria-hidden="true"
        tabIndex={-1}
      />

      <div className="card-media surface-panel relative aspect-[3/4] w-full overflow-hidden">
        {front && (
          <Image
            src={front.src}
            alt={front.alt}
            fill
            sizes={sizes}
            /* Next 16 deprecated `priority` in favour of `preload`,
             * and `preload` is the wrong tool here: it injects a
             * <link> in the head and the docs warn against it when
             * several images could be the LCP depending on viewport,
             * which is exactly a product grid. These two attributes
             * are what `priority` was standing in for anyway. */
            loading={priority ? 'eager' : 'lazy'}
            fetchPriority={priority ? 'high' : undefined}
            /* No transition utility: .card-media img owns both the
             * fade and the hover scale, and a `transition-opacity`
             * class here would narrow transition-property to opacity
             * from a layer that wins, leaving the scale to snap. */
            className={`object-cover ${back ? 'group-hover:opacity-0' : ''} ${
              !product.inStock ? 'opacity-75' : ''
            }`}
          />
        )}

        {back && (
          <Image
            src={back.src}
            alt=""
            aria-hidden="true"
            fill
            sizes={sizes}
            loading="lazy"
            className="object-cover opacity-0 group-hover:opacity-100"
          />
        )}

        {/* Badges. Every one a product qualifies for renders, stacked -
            a discounted bestseller is both of those things. */}
        {/* Top-left, with room kept for the save button opposite.
              On a 154px card at 360px wide, "BESTSELLER" was 102px and
              the control beside it 44px: 3px apart at the top, and
              moving the badges to the bottom only put them 10px INTO
              the quick-add instead. Neither corner has room for both at
              the badge's old width, so the badge got narrower rather
              than the card getting a new corner. */}
          <div className="pointer-events-none absolute left-0 top-0 z-[2] flex max-w-[calc(100%-3.25rem)] flex-col items-start gap-1 p-2 sm:p-2.5">
          {badges.map((badge) => (
            <span key={badge.label} className={`${BADGE_BASE} ${badge.style}`}>
              {badge.label}
            </span>
          ))}
        </div>

        {!product.inStock && (
          <span
            className={`${BADGE_BASE} absolute bottom-2.5 left-2.5 z-[2] bg-graphite text-porcelain`}
          >
            Sold out
          </span>
        )}

        <SaveButton slug={product.slug} name={product.name} />

        {quickAdd && product.inStock && (
          <QuickAdd
              variants={quickAddVariants}
              productName={product.name}
              pricePaise={product.pricePaise}
            />
        )}
      </div>

      <div className="pt-3.5">
        {/* Two lines, and the room for two lines whether or not it
              needs them. Without the reservation a one-line name beside
              a two-line one puts their prices on different rows, which
              is the thing a grid is for. */}
          <h3 className="font-display line-clamp-2 min-h-[3.3rem] text-[1.1875rem] font-normal leading-snug">
          <Link
            href={`/product/${product.slug}`}
            className="card-name relative z-[2]"
          >
            {product.name}
          </Link>
        </h3>

        <p className="mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <span className="surface-accent text-[0.9375rem]">
            {formatPrice(product.pricePaise)}
          </span>
          {product.compareAtPricePaise && (
            <span className="surface-muted text-[0.8125rem] line-through">
              {formatPrice(product.compareAtPricePaise)}
            </span>
          )}
        </p>

        {swatches.length > 0 && (
          /* The colour is announced as real hidden text, not as an
           * aria-label. ARIA forbids aria-label on a <p>, because a
           * paragraph has no role for it to name - browsers and
           * screen readers are free to ignore it, so the colour would
           * simply never be announced. */
          <p className="mt-2.5 flex items-center gap-1.5">
            <span className="sr-only">
              Colour: {swatches.map((entry) => entry.name).join(', ')}
            </span>
            {swatches.map((swatch) => (
              <span
                key={swatch.hex}
                aria-hidden="true"
                title={swatch.name}
                style={{ backgroundColor: swatch.hex }}
                className="surface-line block h-[10px] w-[10px] rounded-full border"
              />
            ))}
          </p>
        )}
      </div>
    </article>
  );
}
