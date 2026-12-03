/* ==================================================================
 *  You & Me - LOOKBOOK
 *  ------------------------------------------------------------------
 *  The editorial gallery at /lookbook. Add an entry by copying a
 *  block below. `span` controls how much of the grid the image takes
 *  on desktop, which is what gives the page its editorial rhythm.
 * ================================================================== */


export type Look = {
  /** Shown as the plate number, e.g. 01. Keep them unique. */
  id: string;
  title: string;
  caption: string;
  src: string;
  alt: string;
  /** Natural width/height of the file - keeps layout shift at zero. */
  width: number;
  height: number;
  /* `span` used to live here. The grid computes its own now -
   * see plateSpans in LookbookGrid - because authored spans only
   * filled a row when they happened to add up to twelve, and one
   * row of this set did not. */
  /** Optional link through to a product page. */
  productSlug?: string;
};

export const lookbookIntro = {
  season: 'Volume I',
  title: 'Quiet Light',
  coverSrc: '/images/lookbook/cover.png',
  coverAlt: 'You & Me Volume I, photographed in Bhubaneswar',
  standfirst:
    'Photographed over two mornings in an empty apartment in Bhubaneswar, with nothing but shutters and the sun. Linen, chanderi and silk organza, worn the way they are meant to be worn — unstyled, lived in, a little creased.',
  credits: [
    'Photography — Studio Meridian',
    'Styling — You & Me atelier',
    'Hair & make-up — Ira Sen',
  ],
};

export const looks: Look[] = [
  {
    id: '01',
    title: 'Morning, unhurried',
    caption:
      'The Fiorella wrap in bone linen, belted low and left to crease.',
    src: '/images/lookbook/look-01.png',
    alt: 'Model in a bone linen wrap dress standing in the light of a shuttered window',
    width: 2000,
    height: 1250,
    productSlug: 'fiorella-wrap-dress',
  },
  {
    id: '02',
    title: 'Two pieces, one line',
    caption: 'Amalfi linen co-ord in sand, shirt left open over the trouser.',
    src: '/images/lookbook/look-02.png',
    alt: 'Model wearing a sand linen co-ord set with the shirt worn open',
    width: 1200,
    height: 1600,
    productSlug: 'amalfi-linen-co-ord',
  },
  {
    id: '03',
    title: 'Indigo, by hand',
    caption:
      'Noor kurta set, hand block printed in Rajasthan. The irregularities are the point.',
    src: '/images/lookbook/look-03.png',
    alt: 'Close view of an indigo hand block printed cotton kurta',
    width: 1200,
    height: 1600,
    productSlug: 'noor-kurta-set',
  },
  {
    id: '04',
    title: 'Pearl organza',
    caption:
      'The Alba saree, pleated sharp and worn with nothing else at all.',
    src: '/images/lookbook/look-04.png',
    alt: 'Model draped in a pearl silk organza saree against a bare plaster wall',
    width: 1600,
    height: 1000,
    productSlug: 'alba-organza-saree',
  },
  {
    id: '05',
    title: 'Tonal thread',
    caption: 'Rosa chikankari, 180 hours of hand work in a single tone.',
    src: '/images/lookbook/look-05.png',
    alt: 'Detail of tonal hand chikankari embroidery on blush georgette',
    width: 1200,
    height: 1600,
    productSlug: 'rosa-chikankari-set',
  },
  {
    id: '06',
    title: 'Fawn, fine rib',
    caption: 'Portofino knit set, worn as one piece.',
    src: '/images/lookbook/look-06.png',
    alt: 'Model in a fawn rib knit top and ankle-length skirt',
    width: 1200,
    height: 1600,
    productSlug: 'portofino-knit-set',
  },
  {
    id: '07',
    title: 'Espresso column',
    caption: 'Orsola, cut narrow and released from the hip.',
    src: '/images/lookbook/look-07.png',
    alt: 'Model in an espresso brown crepe column dress in a doorway',
    width: 1200,
    height: 1600,
    productSlug: 'orsola-column-dress',
  },
  {
    id: '08',
    title: 'Last light',
    caption:
      'Zoya in antique gold, photographed as the sun left the room.',
    src: '/images/lookbook/look-08.png',
    alt: 'Model in an antique gold sequinned tulle lehenga in low evening light',
    width: 2000,
    height: 1250,
    productSlug: 'zoya-sequin-lehenga',
  },
  {
    id: '09',
    title: 'Oyster, on the bias',
    caption: 'The Lucia slip, straps set long.',
    src: '/images/lookbook/look-09.png',
    alt: 'Model in an oyster satin bias slip dress seen from behind',
    width: 1200,
    height: 1600,
    productSlug: 'lucia-slip-dress',
  },
  {
    id: '10',
    title: 'Charcoal drape',
    caption: 'Vela pre-draped saree — on in under a minute.',
    src: '/images/lookbook/look-10.png',
    alt: 'Model wearing a charcoal tissue silk pre-draped saree',
    width: 1200,
    height: 1600,
    productSlug: 'vela-predraped-saree',
  },
];

/** Instagram grid on the home page. Swap these for real post images. */
export const instagramPosts: {
  src: string;
  alt: string;
  /** Link to the specific post once you have real ones. */
  href?: string;
}[] = [
  { src: '/images/instagram/post-1.png', alt: 'Linen wrap dress detail' },
  { src: '/images/instagram/post-2.png', alt: 'Hand block printed cotton' },
  { src: '/images/instagram/post-3.png', alt: 'Organza saree pleats' },
  { src: '/images/instagram/post-4.png', alt: 'Studio flat lay of fabric swatches' },
  { src: '/images/instagram/post-5.png', alt: 'Chikankari embroidery in progress' },
  { src: '/images/instagram/post-6.png', alt: 'Co-ord set styled on the street' },
];
