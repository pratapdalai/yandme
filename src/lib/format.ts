/** Indian-grouped rupee amount, e.g. 189000 -> "₹1,89,000". */
const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });

export function formatPrice(amount: number): string {
  return `₹${inr.format(amount)}`;
}

/** Plain digits for structured data / WhatsApp text. */
export function priceValue(amount: number): string {
  return amount.toFixed(2);
}

export function discountPercent(price: number, compareAt: number): number {
  if (compareAt <= price) return 0;
  return Math.round(((compareAt - price) / compareAt) * 100);
}
