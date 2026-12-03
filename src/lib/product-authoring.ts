/* ==================================================================
 *  Authoring a new piece
 *  ------------------------------------------------------------------
 *  The rules for turning what someone types into a product: the URL
 *  handle, the style code, the GST rate, the size list.
 *
 *  Deliberately NOT marked 'server-only', and deliberately free of any
 *  database import. The add-a-piece form runs in the browser and needs
 *  these same rules to fill the handle in as the title is typed, so
 *  what you see in the field is what the server will store. One copy,
 *  both sides.
 *
 *  Nothing here is trusted. The server re-derives every one of these
 *  values from the submitted form and ignores whatever the browser
 *  computed, because a value arriving from a client is a suggestion
 *  from the client. The sharing is for agreement, not for authority.
 * ================================================================== */

/**
 * Sizes a piece may be cut in, in display order.
 *
 * This list is also spelled out as SIZE_ORDER in
 * src/db/queries/catalogue.ts, which sorts the shop's size filter.
 * They are not imported from one another on purpose: that one orders
 * whatever sizes products actually turned out to have, including any
 * the database acquired some other way, while this one is the shorter
 * question of what the form offers to create.
 */
export const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'Free Size'] as const;

export type SizeName = (typeof SIZES)[number];

export function isSizeName(value: string): value is SizeName {
  return (SIZES as readonly string[]).includes(value);
}

/** The house style code prefix: YM-DR-101. */
export const SKU_PREFIX = 'YM';

/**
 * The gap left between style codes.
 *
 * The catalogue runs 101, 104, 107, 110 - threes, not ones. Whoever
 * numbered it left room between pieces, and a suggestion that breaks
 * the rhythm would be the first thing anyone noticed. Nothing depends
 * on the spacing; it is a courtesy to the existing numbering.
 */
export const SKU_STEP = 3;

/** Two-letter codes for the categories the shop opened with. */
const KNOWN_CATEGORY_CODES: Record<string, string> = {
  dresses: 'DR',
  'co-ords': 'CO',
  'kurta-sets': 'KS',
  sarees: 'SR',
  occasion: 'OC',
};

/**
 * The two letters that stand for a category in a style code.
 *
 * The five the shop opened with are listed above so their codes keep
 * matching the codes already printed on orders and invoices - 'sarees'
 * is SR, not SA, and only the table knows that. A category added later
 * gets initials derived from its slug, which is good enough for a
 * suggestion the owner can type over.
 */
export function categoryCode(slug: string): string {
  const known = KNOWN_CATEGORY_CODES[slug];
  if (known) return known;

  const words = slug.split(/[^a-z0-9]+/i).filter(Boolean);
  const derived =
    words.length >= 2
      ? `${words[0]![0]}${words[1]![0]}`
      : (words[0] ?? 'xx').slice(0, 2);

  return derived.toUpperCase().padEnd(2, 'X').slice(0, 2);
}

/**
 * The next free style code in a category.
 *
 * `existing` is every style code already in that category. An empty
 * category starts at 001; otherwise it carries on from the highest
 * number seen, which is why a code typed by hand out of sequence does
 * not then get handed out twice.
 */
export function suggestSku(code: string, existing: readonly string[]): string {
  const pattern = new RegExp(`^${SKU_PREFIX}-${code}-(\\d+)$`, 'i');

  let highest = 0;
  for (const sku of existing) {
    const match = pattern.exec(sku.trim());
    if (match) highest = Math.max(highest, Number(match[1]));
  }

  const next = highest === 0 ? 1 : highest + SKU_STEP;
  return `${SKU_PREFIX}-${code}-${String(next).padStart(3, '0')}`;
}

/** A variant's code, e.g. YM-DR-101-M. Must match what db:seed built. */
export function variantSku(productSku: string, size: string): string {
  return `${productSku}-${size.replace(/\s+/g, '').toUpperCase()}`;
}

/** The handle column is varchar(160). */
export const HANDLE_MAX = 160;

/**
 * A title turned into the URL segment: /product/<handle>.
 *
 * Accents are stripped rather than dropped, so "Rosé" becomes "rose"
 * and not "ros". The trim after the truncation matters: slicing at 160
 * can land mid-separator and leave a trailing hyphen, which would be a
 * different handle from the one the form showed.
 */
export function slugifyHandle(input: string): string {
  return input
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, HANDLE_MAX)
    .replace(/-+$/, '');
}

/** ₹1,000 in paise - the rate boundary below. */
export const GST_THRESHOLD_PAISE = 100_000;

/**
 * Apparel GST, in basis points: 5% below ₹1,000, 12% at or above.
 *
 * The same rule db:seed applied. It is price-dependent, which is why
 * the form shows the rate it worked out rather than hiding it - the
 * number is snapshotted onto every order line and ends up on an
 * invoice that has to keep saying the same thing forever.
 *
 * Confirm the bands with your accountant; they are set by the GST
 * council and have moved before.
 */
export function taxRateBpFor(pricePaise: number): 500 | 1200 {
  return pricePaise < GST_THRESHOLD_PAISE ? 500 : 1200;
}

/** Rupees typed by a person -> paise. Rejects anything that is not money. */
export function rupeesToPaise(input: string): number | null {
  const cleaned = input.replace(/[,\s₹]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  return Math.round(Number(cleaned) * 100);
}

/**
 * A textarea of one-per-line facts into the JSON array the column holds.
 *
 * Blank lines are dropped rather than stored, because an empty string
 * in `details` renders as an empty bullet on the product page.
 */
export function toLines(input: string, max = 12, maxLength = 200): string[] {
  return input
    .split('\n')
    .map((line) => line.trim().slice(0, maxLength))
    .filter(Boolean)
    .slice(0, max);
}
