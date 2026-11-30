/* ==================================================================
 *  Indian GST
 *  ------------------------------------------------------------------
 *  Two rules drive everything here:
 *
 *  1. Indian retail prices INCLUDE tax. The marked price is what the
 *     customer pays, so tax is *extracted* from it, never added on
 *     top:  tax = price x rate / (10000 + rate)   with rate in basis
 *     points. Adding it instead silently overcharges every customer.
 *
 *  2. Whether a sale is intra-state or inter-state decides the split.
 *     Shipping within our own state produces CGST + SGST at half the
 *     rate each; anywhere else produces a single IGST line at the full
 *     rate. That is decided once, when the order is placed, and then
 *     STORED - an invoice must keep saying the same thing forever,
 *     even if we move the studio.
 *
 *  Apparel rates are price-dependent (broadly 5% below Rs 1,000 and
 *  12% at or above), which is why the rate lives on the product rather
 *  than in a global setting.
 *
 *  Confirm all of this with your accountant before invoicing.
 * ================================================================== */

export type TaxLineInput = {
  title: string;
  rateBp: number;
  amountPaise: number;
};

/**
 * The tax contained within a tax-inclusive amount.
 *
 * Rounded half-up to the paisa. Computed on the line total rather than
 * per unit, so a three-item line cannot drift by a paisa per unit.
 */
export function extractGst(amountPaise: number, rateBp: number): number {
  if (amountPaise <= 0 || rateBp <= 0) return 0;
  return Math.round((amountPaise * rateBp) / (10_000 + rateBp));
}

/** The tax-exclusive value of a tax-inclusive amount. */
export function netOfGst(amountPaise: number, rateBp: number): number {
  return amountPaise - extractGst(amountPaise, rateBp);
}

const formatRate = (rateBp: number) => {
  const percent = rateBp / 100;
  return Number.isInteger(percent) ? `${percent}%` : `${percent.toFixed(2)}%`;
};

/**
 * Split an extracted tax amount into the lines that belong on the
 * invoice.
 *
 * The halves are computed so that CGST + SGST always equals the total
 * exactly: the second line takes the remainder rather than being
 * rounded independently, which would lose or gain a paisa on odd
 * amounts.
 */
export function buildTaxLines({
  amountPaise,
  rateBp,
  intraState,
}: {
  amountPaise: number;
  rateBp: number;
  intraState: boolean;
}): TaxLineInput[] {
  const total = extractGst(amountPaise, rateBp);
  if (total <= 0) return [];

  if (!intraState) {
    return [{ title: `IGST ${formatRate(rateBp)}`, rateBp, amountPaise: total }];
  }

  const halfRate = rateBp / 2;
  const cgst = Math.round(total / 2);
  const sgst = total - cgst;

  return [
    { title: `CGST ${formatRate(halfRate)}`, rateBp: halfRate, amountPaise: cgst },
    { title: `SGST ${formatRate(halfRate)}`, rateBp: halfRate, amountPaise: sgst },
  ];
}

/* ------------------------------------------------------------------ */
/*  States and union territories, for the address form and the         */
/*  intra-state comparison.                                            */
/* ------------------------------------------------------------------ */

export const INDIAN_STATES = [
  'Andaman and Nicobar Islands',
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chandigarh',
  'Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu and Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Ladakh',
  'Lakshadweep',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Puducherry',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
] as const;

export type IndianState = (typeof INDIAN_STATES)[number];

const normalise = (value: string) => value.trim().toLowerCase();

export function isIndianState(value: string): boolean {
  return INDIAN_STATES.some((state) => normalise(state) === normalise(value));
}

/** Compared case- and whitespace-insensitively, since people type this. */
export function isIntraState(
  shippingState: string,
  sellerState: string,
): boolean {
  return normalise(shippingState) === normalise(sellerState);
}

/** A pincode is six digits and never starts with zero. */
export function isValidPincode(value: string): boolean {
  return /^[1-9][0-9]{5}$/.test(value.trim());
}

/** Accepts what Indians actually type, returns E.164 or null. */
export function toE164Indian(input: string): string | null {
  const digits = input.replace(/\D/g, '');
  const local = digits.startsWith('91') && digits.length === 12
    ? digits.slice(2)
    : digits.length === 11 && digits.startsWith('0')
      ? digits.slice(1)
      : digits;
  // Indian mobile numbers are ten digits starting 6-9.
  return /^[6-9][0-9]{9}$/.test(local) ? `+91${local}` : null;
}
