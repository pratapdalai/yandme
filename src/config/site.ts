/* ==================================================================
 *  Y & ME - SITE SETTINGS
 *  ------------------------------------------------------------------
 *  This is the only file you need to touch to change brand details,
 *  the WhatsApp number, Instagram handle, email, address or nav links.
 *
 *  >>> ACTION REQUIRED BEFORE GOING LIVE <<<
 *  Replace every value marked  TODO  below with the real one.
 * ================================================================== */

export const site = {
  /** Brand name, shown in the logo, page titles and WhatsApp messages. */
  name: 'Y & ME',
  /** Used where the full legal/also-known-as name reads better. */
  legalName: 'Y & ME Clothing',
  /** One-line positioning statement. Appears in the footer + meta tags. */
  tagline: 'Contemporary Indian womenswear',
  /** Used as the default meta description and in structured data. */
  description:
    'Y & ME is a contemporary Indian womenswear label - designer dresses, co-ord sets, kurta sets and occasion wear, cut in small batches from considered fabrics. Order on WhatsApp, shipped across India.',

  /** Canonical origin. Override per-environment with NEXT_PUBLIC_SITE_URL. */
  url: (process.env.NEXT_PUBLIC_SITE_URL ?? 'https://yandm.in').replace(
    /\/$/,
    '',
  ),

  /** City / studio line shown on the contact page and in the footer. */
  location: 'Bhubaneswar, Odisha, India',

  /* ---------------------------------------------------------------- */
  /*  Commerce                                                        */
  /* ---------------------------------------------------------------- */

  commerce: {
    /**
     * The state you are registered in. This decides the GST split on
     * every order: shipping within this state produces CGST + SGST,
     * anywhere else produces IGST. Changing it does NOT alter existing
     * invoices - the split is stored on the order when it is placed.
     */
    sellerState: 'Odisha',
    /** TODO: your GSTIN, once registered. Printed on invoices. */
    gstin: '',
    /** Free shipping at or above this, in paise. 300000 = Rs 3,000. */
    freeShippingThresholdPaise: 300_000,
    /** Flat charge below the threshold, in paise. 12000 = Rs 120. */
    shippingFlatPaise: 12_000,
    /**
     * How long an unpaid order keeps its stock held. After this the
     * hold lapses, the sizes go back on sale and the order is marked
     * expired - it is not deleted, so the record survives.
     */
    unpaidOrderHoldHours: 48,
    /** Abandoned baskets are deleted after this many days. */
    abandonedCartDays: 30,
  },

  /**
   * The four promises shown beside the goods. Edit the words here; the
   * icon is chosen by `icon` from a fixed set (truck, return, shield,
   * scissors) so the strip cannot be given an icon that does not exist.
   */
  trustPoints: [
    {
      icon: 'truck',
      title: 'Free shipping over ₹3,000',
      body: 'Across India, dispatched in 3–5 days',
    },
    {
      icon: 'return',
      title: '7-day easy returns',
      body: 'Unworn, tags intact, picked up from you',
    },
    {
      icon: 'shield',
      title: 'Secure payment',
      body: 'UPI, cards and net banking',
    },
    {
      icon: 'scissors',
      title: 'Made in small batches',
      body: 'Cut and finished at our studio',
    },
  ],

  /* ---------------------------------------------------------------- */
  /*  CONTACT - TODO: replace all three with the real details         */
  /* ---------------------------------------------------------------- */

  whatsapp: {
    /**
     * TODO: real number, country code first, digits only.
     * India example: 91 + 10-digit mobile  ->  '919876543210'
     * No "+", no spaces, no dashes. This is used to build wa.me links.
     */
    number: '919000000000',
    /** Human-readable version shown on the page. */
    display: '+91 90000 00000',
  },

  instagram: {
    /** TODO: real handle, without the "@". */
    handle: 'yandm.in',
    get url() {
      return `https://www.instagram.com/${this.handle}/`;
    },
  },

  /** TODO: real inbox. */
  email: 'hello@yandm.in',

  /* ---------------------------------------------------------------- */
  /*  COMMERCE COPY - tweak freely                                    */
  /* ---------------------------------------------------------------- */

  /** Rotating lines in the thin bar above the header. */
  announcements: [
    'Complimentary shipping across India on orders above ₹3,000',
    'Made to order in small batches — dispatch in 3–5 working days',
    'Need a size or a custom length? Message us on WhatsApp',
  ],

  /** Short trust/service promises used on the home and product pages. */
  services: [
    {
      title: 'Made in small batches',
      body: 'Every piece is cut and finished in limited runs, so no two drops are ever quite the same.',
    },
    {
      title: 'Free shipping over ₹3,000',
      body: 'Dispatched within 3–5 working days from our studio, delivered anywhere in India.',
    },
    {
      title: 'Easy 7-day returns',
      body: 'Unworn pieces with tags intact can be returned or exchanged within 7 days of delivery.',
    },
    {
      title: 'Styling on WhatsApp',
      body: 'Sizing questions, fabric swatches, custom lengths — message us and we will help.',
    },
  ],
} as const;

/* ------------------------------------------------------------------ */
/*  Navigation                                                        */
/* ------------------------------------------------------------------ */

export type NavLink = { label: string; href: string };

export const primaryNav: NavLink[] = [
  { label: 'Shop', href: '/shop' },
  { label: 'Lookbook', href: '/lookbook' },
  { label: 'About', href: '/about' },
  { label: 'Contact', href: '/contact' },
];

export const footerNav: { heading: string; links: NavLink[] }[] = [
  {
    heading: 'Shop',
    links: [
      { label: 'All pieces', href: '/shop' },
      { label: 'Dresses', href: '/collections/dresses' },
      { label: 'Co-ord sets', href: '/collections/co-ords' },
      { label: 'Kurta sets', href: '/collections/kurta-sets' },
      { label: 'Occasion', href: '/collections/occasion' },
    ],
  },
  {
    heading: 'The house',
    links: [
      { label: 'Our story', href: '/about' },
      { label: 'Lookbook', href: '/lookbook' },
      { label: 'Contact', href: '/contact' },
      { label: 'Size guide', href: '/size-guide' },
    ],
  },
  {
    heading: 'Help',
    links: [
      { label: 'Shipping & returns', href: '/policies/shipping-returns' },
      { label: 'Privacy policy', href: '/policies/privacy' },
      { label: 'Terms of use', href: '/policies/terms' },
    ],
  },
];

/* ------------------------------------------------------------------ */
/*  Helpers                                                           */
/* ------------------------------------------------------------------ */

/** True while the WhatsApp number is still the placeholder. */
export const whatsappNumberIsPlaceholder = site.whatsapp.number === '919000000000';

/** Absolute URL for a site-relative path. */
export function absoluteUrl(path = '/'): string {
  return `${site.url}${path.startsWith('/') ? path : `/${path}`}`;
}
