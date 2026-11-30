const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });

/**
 * Format an amount held in paise.
 *
 * Money is an integer count of paise everywhere in this codebase - the
 * database, the view models and the WhatsApp messages - and becomes
 * rupees only here, at the moment it is shown to a person. One unit
 * throughout is what stops rounding errors creeping in.
 *
 * 589000 -> "₹5,890"
 */
export function formatPrice(paise: number): string {
  return `₹${inr.format(Math.round(paise / 100))}`;
}

/** Decimal rupees for structured data, e.g. "5890.00". */
export function priceValue(paise: number): string {
  return (paise / 100).toFixed(2);
}

export function discountPercent(price: number, compareAt: number): number {
  if (compareAt <= price) return 0;
  return Math.round(((compareAt - price) / compareAt) * 100);
}
