/* ==================================================================
 *  Colour swatches
 *  ------------------------------------------------------------------
 *  Products carry a colour *name* ("Oyster", "Espresso"), not a hex.
 *  This turns the names actually used in the catalogue into something
 *  a dot can be painted with.
 *
 *  Two deliberate choices:
 *
 *  1. Unknown names return null and the card draws no dot. Guessing a
 *     colour is worse than omitting it - a wrong swatch is a returned
 *     parcel, and the colour name is still written on the product page.
 *
 *  2. Names describing a pattern rather than a flat colour ("Chalk
 *     stripe", "Indigo block print") resolve to their ground colour,
 *     which is the honest half of the answer. The photograph does the
 *     rest.
 *
 *  Adding a colourway: add its name here. If you later store a hex per
 *  product, read that first and keep this as the fallback.
 * ================================================================== */

const SWATCHES: Record<string, string> = {
  'antique gold': '#C9A961',
  blush: '#E8CFC6',
  bone: '#E5DCCB',
  chalk: '#F2EFE6',
  'chalk stripe': '#F2EFE6',
  champagne: '#E6D5B8',
  charcoal: '#3C3C3C',
  espresso: '#4A3328',
  fawn: '#C9AE8D',
  'indigo block print': '#2E4374',
  ivory: '#F4EFE2',
  olive: '#6B6B45',
  oyster: '#DED6C7',
  pearl: '#EDE9E0',
  sand: '#D9C7A8',
  terracotta: '#B5603C',
  white: '#FFFFFF',
};

/** A hex for this colour name, or null when we do not know it. */
export function colourSwatch(name: string): string | null {
  return SWATCHES[name.trim().toLowerCase()] ?? null;
}

/**
 * Swatches for a product's colours, skipping any we cannot paint.
 *
 * Takes a list because a product may one day have several colourways;
 * today each carries a single name, so this usually returns one entry.
 */
export function colourSwatches(
  names: string[],
  limit = 4,
): { name: string; hex: string }[] {
  const out: { name: string; hex: string }[] = [];
  for (const name of names) {
    const hex = colourSwatch(name);
    if (hex && !out.some((entry) => entry.hex === hex)) {
      out.push({ name, hex });
    }
    if (out.length >= limit) break;
  }
  return out;
}
