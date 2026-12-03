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

  /* ---------------------------------------------------------------- */
  /*  THE STORY PAGE - all of it editable at /admin/settings/about     */
  /* ---------------------------------------------------------------- */

  /* These are DEFAULTS, not the live wording. Rows in the settings
   * table override them, field by field - see src/lib/settings.ts.
   * They are the copy the site shipped with, so an empty settings
   * table still renders a finished page rather than a skeleton.
   *
   * What is here is wording and photographs. What is NOT here is the
   * shape of the page: the arch frame, the alternating timeline spine,
   * the reveal timings. That line is deliberate - a shopkeeper should
   * be able to rewrite every word without being able to break the
   * layout from a textarea. */
  about: {
    eyebrow: 'Our story',
    title: 'Two sisters, one',
    /** Set in italic accent beside the title. */
    titleAccent: 'cutting table',
    lede: 'We started You & Me because we could not find the clothes we wanted at a price we could justify. So we learned to make them.',
    metaDescription:
      'You & Me is a small Indian womenswear label run by two sisters — clothes cut in small batches, finished by hand, and priced for people who work for a living.',

    portraitSrc: '/images/editorial/about-portrait.png',
    portraitAlt: 'The founders of You & Me at work in the studio',

    quote: 'We wanted clothes that felt like Milan and were made like India.',
    paragraphs: [
      'One of us had spent a decade in and out of fabric markets; the other had spent it watching her sister come home with cloth and no idea what to do with it. In 2021 we made three dresses on a dining table in Bhubaneswar. People asked where they could buy them. We said we would get back to them, and then we had to work out how.',
      'The brief has not changed since. Fluid, unfussy shapes that hold their line. Fabric you want to keep touching. Finishing you only notice when it is missing. And no part of the process where someone is being squeezed so the price can drop.',
      'Everything you see here was cut in our studio, checked by one of us, and folded into its bag by hand. If a piece does not sit right, it does not leave.',
    ],

    principlesEyebrow: 'How we work',
    principlesTitle: 'Four things we will',
    principlesAccent: 'not trade away',
    principles: [
      {
        title: 'Small batches, on purpose',
        body: 'Nothing is made in hundreds. We cut twenty or thirty of a style, see how they wear, and change what needs changing before we cut again. It means less waste and better clothes.',
      },
      {
        title: 'Fabric before everything',
        body: 'European flax, handloom cotton, chanderi, mulberry silk. We buy from mills and weavers we have met, and we would rather make fewer pieces than drop to a cheaper cloth.',
      },
      {
        title: 'Finished by hand',
        body: 'Hems, linings, closures, the inside of a seam. The parts nobody photographs are the parts that decide whether a piece lasts two seasons or ten.',
      },
      {
        title: 'Honest prices',
        body: 'We sell directly, over WhatsApp, with no store in between. That is the only reason a hand-finished linen dress can sit where it does on our price list.',
      },
    ],

    detailSrc: '/images/editorial/about-detail.png',
    detailAlt: 'Hand finishing a hem at the You & Me studio',

    timelineEyebrow: 'So far',
    timelineTitle: 'A short',
    timelineAccent: 'history',
    timeline: [
      {
        year: '2021',
        text: 'Three dresses, cut on a dining table, sold to friends who asked where they could get one.',
      },
      {
        year: '2023',
        text: 'The studio in Bhubaneswar. Two tailors, a fabric library, and our first proper collection.',
      },
      {
        year: '2024',
        text: 'Hand block printing with a family workshop in Rajasthan, and chikankari from Lucknow.',
      },
      {
        year: 'Now',
        text: 'Shipping across India, made to order in your measurements when you need it.',
      },
    ],
  },

  /* ---------------------------------------------------------------- */
  /*  THE HOME PAGE - editable at /admin/settings/home                 */
  /* ---------------------------------------------------------------- */

  /* Defaults, not live values. The hero's proportions, the arch, the
   * turning seal, the order the columns take on a phone - all of that
   * stays in the components, where the measurements behind it are
   * written down. What is here is what it says. */
  home: {
    /** The vertical label beside the hero, 1536px and up. */
    heroEdgeLabel: 'Vol. II — Wedding Season 2026',
    heroEyebrow: 'The festive edit',
    /* Two lines, each with an italic ending. They are separate fields
     * rather than one string because each half must stay on its own
     * line, which is a thing the markup does and wording cannot. */
    heroLineOne: 'Woven in',
    heroLineOneAccent: 'gold.',
    heroLineTwo: 'Worn by',
    heroLineTwoAccent: 'you.',
    heroLede:
      'Kanchi temple borders, silk organza and hand-set zari, cut in small batches at our studio and finished by hand.',
    heroImageSrc: '/images/hero/hero-primary.png',
    heroImageAlt:
      'A model in a gold-bordered silk organza drape, photographed in morning light',
    /** Small italic note above the arch's right edge. */
    heroLookNumber: 'no. 07',
    /** Text around the turning seal. Keep the trailing separator. */
    heroSealText: 'Hand-finished · Bhubaneswar · Since 2021 · ',
    heroPrimaryLabel: 'Shop the edit',
    heroPrimaryHref: '/collections/occasion',
    heroSecondaryLabel: 'View lookbook',
    heroSecondaryHref: '/lookbook',

    storyEyebrow: 'Our story',
    storyTitle: 'Two sisters, one',
    storyTitleAccent: 'cutting table',
    storyImageSrc: '/images/editorial/story-atelier.png',
    storyImageAlt:
      'The You & Me atelier, with cut pieces laid out on a work table',
    storyParagraphs: [
      'You & Me began with a wardrobe problem. We wanted clothes that felt like the ones we saw in Milan and Florence - unhurried, beautifully cut, quiet - made from the fabrics we grew up around, and priced for people who actually work for a living.',
      'So we started making them. Everything is cut in small batches at our studio, finished by hand, and checked by one of us before it is packed. If a piece does not sit right, it does not leave.',
    ],
    storyLinkLabel: 'Read our story',
    storyLinkHref: '/about',
  },

  /* ---------------------------------------------------------------- */
  /*  THE CONTACT PAGE - editable at /admin/settings/contact           */
  /* ---------------------------------------------------------------- */

  /* The WhatsApp number, Instagram handle, email and location are NOT
   * here: they are already editable above, and the four cards read
   * them from there. What is here is the wording around them. */
  contact: {
    eyebrow: 'Contact',
    title: 'Talk to',
    titleAccent: 'us',
    lede: 'WhatsApp is fastest — it is where we take orders, advise on sizing and send fabric photographs. Email and the form below work just as well.',
    metaDescription:
      'Talk to us on WhatsApp, Instagram or email. Sizing, custom pieces, existing orders and wholesale — we reply within one working day.',

    /** The small line under each of the four contact cards. */
    whatsappNote: 'Usually within an hour',
    instagramNote: 'New pieces first',
    emailNote: 'Within one working day',
    studioNote: 'Visits by appointment',

    formHeading: 'Send us a message',
    formNote:
      'Tell us what you are after and we will come back with options, sizing and a timeline.',

    studioImageSrc: '/images/editorial/contact-studio.png',
    studioImageAlt: 'The You & Me studio, with rails of finished pieces',

    faqEyebrow: 'Before you ask',
    faqTitle: 'The questions we get most',
    /* These are also published as FAQPage structured data, so they
     * are what Google may show directly under the search result.
     * Worth writing as answers rather than as notes to self. */
    faqs: [
      {
        question: 'How do I actually order?',
        answer:
          'Tap "Order on WhatsApp" on any piece. It opens a chat with the name, style code, size and price already written out. We confirm availability, take payment there, and send you a tracking link once it ships.',
      },
      {
        question: 'What if I am between sizes?',
        answer:
          'Message us with your bust, waist and hip measurements and we will tell you which size to take — or cut it to your measurements if the piece is made to order.',
      },
      {
        question: 'Do you ship outside India?',
        answer:
          'Yes, but it is quoted per order because rates vary a lot. Send us your city and we will come back with a price and a timeline.',
      },
      {
        question: 'Can you make something custom?',
        answer:
          'Often, yes — a different length, a sleeve change, or an existing style in another fabric from our library. Ask us and we will tell you what is possible and what it costs.',
      },
    ],
  },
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
