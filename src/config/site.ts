/* ==================================================================
 *  You & Me - SITE SETTINGS
 *  ------------------------------------------------------------------
 *  This is the only file you need to touch to change brand details,
 *  the WhatsApp number, Instagram handle, email, address or nav links.
 *
 *  >>> ACTION REQUIRED BEFORE GOING LIVE <<<
 *  Replace every value marked  TODO  below with the real one.
 * ================================================================== */

export const site = {
  /** Brand name, shown in the logo, page titles and WhatsApp messages. */
  name: 'You & Me',
  /** Used where the full legal/also-known-as name reads better.
   *
   *  This is the registered entity, confirmed by the owner, so it is
   *  the brand name and not a leftover: the registration carries the
   *  new name too. Title case rather than caps for the same reason the
   *  wordmark takes its capitals from `uppercase` instead of the stored
   *  string - this one renders inside a paragraph in the footer, beside
   *  the registered address and the GSTIN, where caps would shout. */
  legalName: 'You & Me Clothing',

  /* ----------------------------------------------------------------
   *  Statutory details for the footer
   *  ----------------------------------------------------------------
   *  Indian e-commerce rules (Consumer Protection (E-Commerce) Rules
   *  2020) require a seller's registered address and a named grievance
   *  officer with a contact route to be displayed.
   *
   *  Left empty on purpose: these are legal facts about a real
   *  business and must not be guessed. Every field below renders only
   *  when it is filled in, so the footer stays correct while they are
   *  blank - it simply omits the line.
   * ---------------------------------------------------------------- */

  /** TODO: full registered address, one line. */
  registeredAddress: '',

  /** TODO: the person named as grievance officer. */
  grievanceOfficer: {
    name: '',
    designation: '',
    email: '',
    phone: '',
  },
  /** One-line positioning statement. Appears in the footer + meta tags. */
  tagline: 'Contemporary Indian womenswear',
  /** Used as the default meta description and in structured data. */
  description:
    'You & Me is a contemporary Indian womenswear label — designer dresses, co-ord sets, kurta sets and occasion wear, cut in small batches from considered fabrics. Order on WhatsApp, shipped across India.',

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
     * Country code first, digits only - no "+", spaces or dashes.
     * India: 91 + the 10-digit mobile. Used to build wa.me links.
     *
     * This is the default. A number saved in the admin settings screen
     * overrides it at runtime, so changing it here only affects a
     * fresh install or a database that has never been edited.
     */
    number: '917619396537',
    /** Human-readable version shown on the page. */
    display: '+91 76193 96537',
  },

  instagram: {
    /** TODO: real handle, without the "@". */
    handle: 'yandm.in',
    get url() {
      return `https://www.instagram.com/${this.handle}/`;
    },
  },

  /**
   * The default inbox. An address saved in the admin settings screen
   * overrides it at runtime, so editing here only affects a fresh
   * install or a database that has never been edited.
   */
  email: 'contact@yandm.in',

  /* ---------------------------------------------------------------- */
  /*  COMMERCE COPY - tweak freely                                    */
  /* ---------------------------------------------------------------- */

  /** Rotating lines in the thin bar above the header. */
  announcements: [
    'Free shipping above ₹3,000',
    '7-day easy returns',
    'Made to measure on request',
  ],

  /** Short trust/service promises used on the home and product pages. */
  services: [
    {
      icon: 'scissors',
      title: 'Hand-finished',
      body: 'Every piece is cut and finished in limited runs, so no two drops are ever quite the same.',
    },
    {
      icon: 'truck',
      title: 'Free shipping above ₹3,000',
      body: 'Dispatched within 3–5 working days from our studio, delivered anywhere in India.',
    },
    {
      icon: 'return',
      title: '7-day returns',
      body: 'Unworn pieces with tags intact can be returned or exchanged within 7 days of delivery.',
    },
    {
      icon: 'shield',
      title: 'Made to measure',
      body: 'Sizing questions, fabric swatches, custom lengths — message us and we will help.',
    },
  ],
} as const;

/* ------------------------------------------------------------------ */
/*  Navigation                                                        */
/* ------------------------------------------------------------------ */

export type NavLink = { label: string; href: string };

/* Four items, because a fifth starts to read as a utility bar rather
 * than a masthead. Contact is not dropped - it lives in the footer and
 * in the mobile menu, where someone looking for it will go. */
export const primaryNav: NavLink[] = [
  { label: 'Shop', href: '/shop' },
  { label: 'Festive', href: '/collections/occasion' },
  { label: 'Lookbook', href: '/lookbook' },
  { label: 'Story', href: '/about' },
];

export const footerNav: { heading: string; links: NavLink[] }[] = [
  {
    heading: 'Shop',
    links: [
      { label: 'All pieces', href: '/shop' },
      { label: 'Dresses', href: '/collections/dresses' },
      { label: 'Co-ord sets', href: '/collections/co-ords' },
      { label: 'Kurta sets', href: '/collections/kurta-sets' },
      { label: 'Sarees & drapes', href: '/collections/sarees' },
      { label: 'Festive', href: '/collections/occasion' },
    ],
  },
  {
    heading: 'The house',
    links: [
      { label: 'Our story', href: '/about' },
      { label: 'Lookbook', href: '/lookbook' },
      { label: 'Contact', href: '/contact' },
    ],
  },
  {
    heading: 'Help',
    links: [
      { label: 'Shipping & returns', href: '/policies/shipping-returns' },
      { label: 'Size guide', href: '/size-guide' },
      { label: 'FAQ', href: '/contact#faq' },
      { label: 'Privacy policy', href: '/policies/privacy' },
      { label: 'Your data', href: '/privacy-request' },
      { label: 'Terms of use', href: '/policies/terms' },
    ],
  },
];

/* ------------------------------------------------------------------ */
/*  Helpers                                                           */
/* ------------------------------------------------------------------ */

/**
 * The number this project ships with, before anyone sets a real one.
 *
 * A named constant rather than the literal typed out wherever it is
 * needed: the same string lived in two files, and the moment one of
 * them was updated the other became a check that could never fire.
 */
export const PLACEHOLDER_WHATSAPP_NUMBER = '919000000000';

/** True while the WhatsApp number is still the placeholder. */
export const whatsappNumberIsPlaceholder =
  (site.whatsapp.number as string) === PLACEHOLDER_WHATSAPP_NUMBER;

/** Absolute URL for a site-relative path. */
export function absoluteUrl(path = '/'): string {
  return `${site.url}${path.startsWith('/') ? path : `/${path}`}`;
}
