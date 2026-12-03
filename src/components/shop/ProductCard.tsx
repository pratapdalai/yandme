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

/* ONE badge style, and it deliberately does not read the section.
 *
 * These were `surface-accent border border-current`: gold on a dark
 * Section, sienna on an ivory one. That is the right instinct for text
 * sitting ON a section, and the wrong one for a badge, because a badge
 * sits on a PHOTOGRAPH. On the dark home carousel the gold outline was
 * drawn over whatever the top-left corner of the image happened to be,
 * and over a pale wall or an ivory dupatta it vanished. The fallback
 * further down was also written out as its own literal, so editing one
 * and not the other could put "New" and "Bestseller" side by side in
 * two different colours - which is what had happened.
 *
 * Cream at 90% gives every badge its own ground, so what is underneath
 * stops mattering: 12:1 for the emerald text, on both surfaces and
 * over any image. One constant, used four times and once more as the
 * fallback. */
const BADGE_EDITORIAL = 'border border-gold bg-porcelain/90 text-emerald-deep';

const BADGE_STYLE: Record<string, string> = {
  Bestseller: BADGE_EDITORIAL,
  New: BADGE_EDITORIAL,
  Limited: BADGE_EDITORIAL,
  'Last few': BADGE_EDITORIAL,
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
 * What did change: Bestseller lost its gold fill. One cream-ground
 * style for the four editorial badges, and a solid fill kept for the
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
          style: BADGE_STYLE[product.badge] ?? BADGE_EDITORIAL,
        }
      : null,
    lastFew && product.badge !== 'Last few'
      ? { label: `Last ${unitsLeft}`, style: BADGE_EDITORIAL }
      : null,
  ]
    .filter((b): b is { label: string; style: string } => b !== null)
    .slice(0, 2);

  return (
    /* A column, full height, with the price row pushed to the bottom.
     *
     * The name used to reserve two lines whether it needed them or
     * not - min-h-[3.3rem] - so a one-line name left a 35px hole
     * above its own price on every card on the site, to buy
     * alignment with a neighbour that might wrap. Now the article
     * fills its grid row (items stretch by default, in grid and in
     * the flex rails), the name takes the height it needs, and the
     * price group sits on the bottom edge. A row where something
     * wraps still lines its prices up, because every card in that
     * row is as tall as the tallest; a row where nothing wraps has
     * no hole, because there is no reserved line to leave empty. */
    <article className="group relative flex h-full flex-col">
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
            /* 60%, not 75%. A sold-out piece should read as closed
             * from across the grid without having to find the label -
             * and the quick-add row is already withheld below, so the
             * card has nothing to offer at full strength. */
            className={`object-cover ${back ? 'group-hover:opacity-0' : ''} ${
              !product.inStock ? 'opacity-60' : ''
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
            /* The dimming has to apply to the hover frame too, or a
             * sold-out card came back to full strength under the
             * cursor - the one moment someone is deciding. */
            className={`object-cover opacity-0 ${
              product.inStock
                ? 'group-hover:opacity-100'
                : 'group-hover:opacity-60'
            }`}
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

      <div className="flex flex-1 flex-col pt-3.5">
        {/* Still clamped to two lines - a third line of name would
            push the price out of the row - but no longer padded out
            to two when it only has one. */}
        <h3 className="font-display line-clamp-2 text-[1.1875rem] font-normal leading-snug">
          <Link
            href={`/product/${product.slug}`}
            className="card-name relative z-[2]"
          >
            {product.name}
          </Link>
        </h3>

        {/* Price and colours travel together, so the two stay the
            same distance apart whatever the row does. mt-auto on the
            group, not on the price alone: with it on the price, a
            card whose colour is unrecognised would have no swatch row
            under it and its price would drop to the floor on its own,
            out of line with the rest. */}
        <div className="mt-auto pt-1.5">
        <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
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
                /* .swatch-dot, not .surface-line. --surface-line on a
                 * dark Section is emerald-line, a dark green: an
                 * Espresso or Charcoal dot ringed in dark green on
                 * dark emerald is a dark circle on a dark ground, and
                 * the two dark colourways simply were not there on the
                 * home carousel. .swatch-dot keeps the ivory hairline
                 * on cream and switches to a light one on dark. */
                className="swatch-dot block h-[10px] w-[10px] rounded-full"
              />
            ))}
          </p>
        )}
        </div>
      </div>
    </article>
  );
}
