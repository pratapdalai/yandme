/* ==================================================================
 *  You & Me - PRODUCT CATALOGUE
 *  ------------------------------------------------------------------
 *  Add a new product by copying one block in the `products` array
 *  below and editing the values. Everything else on the site (shop
 *  grid, filters, product page, sitemap, structured data, related
 *  products) updates automatically.
 *
 *  Full step-by-step instructions live in README.md.
 * ================================================================== */

/** Sizes the filter UI offers, in display order. */
export const ALL_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'Free Size'] as const;
export type Size = (typeof ALL_SIZES)[number];

export type CategoryId =
  | 'dresses'
  | 'co-ords'
  | 'kurta-sets'
  | 'sarees'
  | 'occasion';

export type ProductImage = {
  /** Path under /public, e.g. '/images/products/fiorella-1.png' */
  src: string;
  /** Describe the garment for screen readers and for SEO. */
  alt: string;
};

export type Product = {
  /** URL segment: /product/<slug>. Lowercase, hyphens, no spaces. */
  slug: string;
  name: string;
  /** Your internal style code. Shown on the product page + WhatsApp order. */
  sku: string;
  category: CategoryId;
  /** Price in whole rupees. 4890 renders as 4,890. */
  price: number;
  /** Optional was-price for a markdown. Leave out if not on offer. */
  compareAtPrice?: number;
  colour: string;
  fabric: string;
  sizes: Size[];
  /** One line under the title on the product page + card hover. */
  summary: string;
  /** Two or three sentences. Shown on the product page and in meta tags. */
  description: string;
  /** Bulleted facts: construction, fit, lining, closures. */
  details: string[];
  /** Bulleted care instructions. */
  care: string[];
  /** Note about the fit on the model. Optional. */
  modelNote?: string;
  /** First image is the card image; second is the hover image. 3+ is ideal. */
  images: ProductImage[];
  /** Small corner label on the card. */
  badge?: 'New' | 'Bestseller' | 'Limited' | 'Last few';
  /** Show on the home page featured rail. */
  featured?: boolean;
  /** Set false to mark sold out - the card and button update themselves. */
  inStock: boolean;
  /** Cut to order rather than held in stock. */
  madeToOrder?: boolean;
};

export const categories: {
  id: CategoryId;
  label: string;
  /** Used on /collections/<id> pages. */
  title: string;
  blurb: string;
  image: string;
}[] = [
  {
    id: 'dresses',
    label: 'Dresses',
    title: 'Dresses',
    blurb:
      'Fluid silhouettes in linen, crepe and handloom cotton — cut to move, finished to last.',
    image: '/images/collections/dresses.png',
  },
  {
    id: 'co-ords',
    label: 'Co-ord Sets',
    title: 'Co-ord Sets',
    blurb:
      'Two pieces, one considered line. Wear them together, or break them apart.',
    image: '/images/collections/co-ords.png',
  },
  {
    id: 'kurta-sets',
    label: 'Kurta Sets',
    title: 'Kurta Sets',
    blurb:
      'Quiet everyday Indianwear — block prints, hand-finished hems, generous pockets.',
    image: '/images/collections/kurta-sets.png',
  },
  {
    id: 'sarees',
    label: 'Sarees & Drapes',
    title: 'Sarees & Drapes',
    blurb:
      'Pre-draped and classic, in organza, chanderi and tissue silk.',
    image: '/images/collections/sarees.png',
  },
  {
    id: 'occasion',
    label: 'Festive',
    title: 'Festive',
    blurb:
      'For the mehendi, the reception, the dinner that matters. Hand embroidery, made to order.',
    image: '/images/collections/occasion.png',
  },
];

/* ------------------------------------------------------------------ */
/*  THE CATALOGUE                                                     */
/* ------------------------------------------------------------------ */

export const products: Product[] = [
  {
    slug: 'fiorella-wrap-dress',
    name: 'Fiorella Wrap Dress',
    sku: 'YM-DR-101',
    category: 'dresses',
    price: 5890,
    colour: 'Bone',
    fabric: '100% European flax linen',
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    summary: 'A true wrap in washed linen, with a self-tie waist.',
    description:
      'The Fiorella is our take on the wrap dress — cut from washed European flax that softens with every wear. A deep V, a self-tie waist you can set high or low, and a skirt that falls just below the calf. It creases the way good linen should.',
    details: [
      'True wrap closure with an inner tie and a hidden press stud',
      'Self-fabric belt, 2.5 cm wide',
      'Three-quarter sleeves with a turn-back cuff',
      'Unlined; mid-calf length',
      'Regular fit — true to size',
    ],
    care: [
      'Machine wash cold on a gentle cycle, like colours',
      'Do not bleach; do not tumble dry',
      'Warm iron while slightly damp',
      'Dry flat in shade',
    ],
    modelNote: 'Model is 5’8” and wears a size S.',
    images: [
      {
        src: '/images/products/fiorella-wrap-dress-1.png',
        alt: 'Bone linen wrap dress with a self-tie waist, photographed front on',
      },
      {
        src: '/images/products/fiorella-wrap-dress-2.png',
        alt: 'Side view of the Fiorella linen wrap dress showing the mid-calf hem',
      },
      {
        src: '/images/products/fiorella-wrap-dress-3.png',
        alt: 'Close detail of the Fiorella dress collar and self-fabric belt',
      },
    ],
    badge: 'Bestseller',
    featured: true,
    inStock: true,
  },
  {
    slug: 'orsola-column-dress',
    name: 'Orsola Column Dress',
    sku: 'YM-DR-104',
    category: 'dresses',
    price: 7490,
    compareAtPrice: 8900,
    colour: 'Espresso',
    fabric: 'Matte viscose crepe',
    sizes: ['XS', 'S', 'M', 'L'],
    summary: 'A long, lean column with a bias-cut skirt.',
    description:
      'Cut narrow through the body and released from the hip, the Orsola reads as one clean line. The crepe is matte and heavy enough to skim rather than cling, which is why it works for both a dinner and a long day.',
    details: [
      'Boat neck with a concealed back zip',
      'Bias-cut skirt panel for weight and fall',
      'Fully lined bodice',
      'Ankle length',
      'Slim fit — size up for a relaxed line',
    ],
    care: [
      'Dry clean only',
      'Cool iron on the reverse',
      'Store on a padded hanger',
    ],
    modelNote: 'Model is 5’9” and wears a size XS.',
    images: [
      {
        src: '/images/products/orsola-column-dress-1.png',
        alt: 'Espresso brown crepe column dress with a boat neck',
      },
      {
        src: '/images/products/orsola-column-dress-2.png',
        alt: 'Back view of the Orsola column dress showing the concealed zip',
      },
      {
        src: '/images/products/orsola-column-dress-3.png',
        alt: 'Detail of the bias-cut skirt panel on the Orsola dress',
      },
    ],
    featured: true,
    inStock: true,
  },
  {
    slug: 'lucia-slip-dress',
    name: 'Lucia Slip Dress',
    sku: 'YM-DR-107',
    category: 'dresses',
    price: 4890,
    colour: 'Oyster',
    fabric: 'Sandwashed satin',
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    summary: 'A bias slip with adjustable straps and a cowl back.',
    description:
      'The slip we keep remaking. Sandwashed satin, cut on the bias so it moves with you, with a soft cowl at the back and straps you can set yourself. Layer it over a fitted tee in winter.',
    details: [
      'Bias cut with French seams throughout',
      'Adjustable 8 mm straps',
      'Cowl back, no closures',
      'Side slit to mid-thigh',
      'Relaxed fit through the hip',
    ],
    care: [
      'Hand wash cold, or dry clean',
      'Do not wring',
      'Cool iron on the reverse',
    ],
    images: [
      {
        src: '/images/products/lucia-slip-dress-1.png',
        alt: 'Oyster satin bias slip dress with thin adjustable straps',
      },
      {
        src: '/images/products/lucia-slip-dress-2.png',
        alt: 'Back view of the Lucia slip dress showing the soft cowl',
      },
      {
        src: '/images/products/lucia-slip-dress-3.png',
        alt: 'Detail of the adjustable strap and French seam on the Lucia slip dress',
      },
    ],
    badge: 'New',
    featured: true,
    inStock: true,
  },
  {
    slug: 'serena-shirt-dress',
    name: 'Serena Shirt Dress',
    sku: 'YM-DR-110',
    category: 'dresses',
    price: 5290,
    colour: 'Chalk stripe',
    fabric: 'Handloom cotton',
    sizes: ['S', 'M', 'L', 'XL', 'XXL'],
    summary: 'An oversized shirt dress in handloom cotton, with pockets.',
    description:
      'Built like a man’s shirt and sized like a dress. Woven on a handloom in fine cotton, with a soft collar, a dropped shoulder and two deep patch pockets. It works open over trousers just as well.',
    details: [
      'Full button placket with corozo buttons',
      'Dropped shoulder, oversized fit',
      'Two patch pockets at the hip',
      'Curved shirt-tail hem, below knee',
      'Removable self-fabric belt',
    ],
    care: [
      'Machine wash cold on a gentle cycle',
      'Expect a small amount of shrinkage on first wash',
      'Warm iron',
    ],
    images: [
      {
        src: '/images/products/serena-shirt-dress-1.png',
        alt: 'Chalk striped handloom cotton shirt dress worn with the belt tied',
      },
      {
        src: '/images/products/serena-shirt-dress-2.png',
        alt: 'Serena shirt dress worn open as a layer over trousers',
      },
      {
        src: '/images/products/serena-shirt-dress-3.png',
        alt: 'Detail of the corozo buttons and patch pocket on the Serena shirt dress',
      },
    ],
    inStock: true,
  },
  {
    slug: 'amalfi-linen-co-ord',
    name: 'Amalfi Linen Co-ord',
    sku: 'YM-CO-201',
    category: 'co-ords',
    price: 6490,
    colour: 'Sand',
    fabric: 'Washed linen blend',
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    summary: 'A boxy shirt and wide-leg trouser, sold as a set.',
    description:
      'Our most-worn set. A short boxy shirt with a notch collar, and a wide-leg trouser with a flat front and an elasticated back — so it reads tailored but packs like holiday clothes.',
    details: [
      'Set of two: shirt and trouser',
      'Shirt: boxy, cropped at the high hip, notch collar',
      'Trouser: flat front, elasticated back waist, side pockets',
      'Full-length leg with a clean hem',
      'Both pieces unlined',
    ],
    care: [
      'Machine wash cold, like colours',
      'Line dry in shade',
      'Warm iron while damp',
    ],
    modelNote: 'Model is 5’7” and wears a size S.',
    images: [
      {
        src: '/images/products/amalfi-linen-co-ord-1.png',
        alt: 'Sand coloured linen co-ord set with a boxy shirt and wide-leg trousers',
      },
      {
        src: '/images/products/amalfi-linen-co-ord-2.png',
        alt: 'Side view of the Amalfi linen co-ord showing the wide trouser leg',
      },
      {
        src: '/images/products/amalfi-linen-co-ord-3.png',
        alt: 'Detail of the notch collar on the Amalfi linen shirt',
      },
    ],
    badge: 'Bestseller',
    featured: true,
    inStock: true,
  },
  {
    slug: 'portofino-knit-set',
    name: 'Portofino Knit Set',
    sku: 'YM-CO-204',
    category: 'co-ords',
    price: 7890,
    colour: 'Fawn',
    fabric: 'Cotton-modal rib knit',
    sizes: ['XS', 'S', 'M', 'L'],
    summary: 'A fine rib knit top and column skirt in one tone.',
    description:
      'A quiet two-piece in a fine cotton-modal rib. The top sits at the waist with a scooped neck; the skirt follows the body and finishes at the ankle. Worn together it looks like a dress, which is the point.',
    details: [
      'Set of two: knit top and skirt',
      'Fine 2x2 rib, 240 gsm',
      'Top: scoop neck, fitted, waist length',
      'Skirt: elasticated waist, straight to the ankle, back slit',
      'Four-way stretch',
    ],
    care: [
      'Hand wash cold and dry flat to keep its shape',
      'Do not tumble dry',
      'Steam rather than iron',
    ],
    images: [
      {
        src: '/images/products/portofino-knit-set-1.png',
        alt: 'Fawn rib knit two-piece with a scoop neck top and ankle-length skirt',
      },
      {
        src: '/images/products/portofino-knit-set-2.png',
        alt: 'Back view of the Portofino knit set showing the skirt slit',
      },
      {
        src: '/images/products/portofino-knit-set-3.png',
        alt: 'Close detail of the fine rib knit used for the Portofino set',
      },
    ],
    badge: 'New',
    inStock: true,
  },
  {
    slug: 'ravello-poplin-set',
    name: 'Ravello Poplin Set',
    sku: 'YM-CO-207',
    category: 'co-ords',
    price: 5690,
    colour: 'Ivory',
    fabric: 'Cotton poplin',
    sizes: ['S', 'M', 'L', 'XL', 'XXL'],
    summary: 'A sleeveless top and pleated midi skirt in crisp poplin.',
    description:
      'Crisp, cool and unfussy. A sleeveless top with a high neck, paired with a knife-pleated midi that holds its shape all day. The poplin is mercerised, so it keeps a slight sheen after washing.',
    details: [
      'Set of two: top and skirt',
      'Top: high neck, sleeveless, back keyhole with a loop closure',
      'Skirt: knife pleats, concealed side zip, midi length',
      'Skirt is half-lined',
      'Relaxed fit',
    ],
    care: ['Machine wash cold', 'Line dry', 'Press pleats with a warm iron'],
    images: [
      {
        src: '/images/products/ravello-poplin-set-1.png',
        alt: 'Ivory cotton poplin set with a sleeveless high-neck top and pleated midi skirt',
      },
      {
        src: '/images/products/ravello-poplin-set-2.png',
        alt: 'Movement shot of the Ravello pleated poplin skirt',
      },
      {
        src: '/images/products/ravello-poplin-set-3.png',
        alt: 'Detail of the knife pleats on the Ravello poplin skirt',
      },
    ],
    inStock: true,
  },
  {
    slug: 'noor-kurta-set',
    name: 'Noor Kurta Set',
    sku: 'YM-KS-301',
    category: 'kurta-sets',
    price: 4290,
    colour: 'Indigo block print',
    fabric: 'Hand block printed cotton',
    sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
    summary: 'A straight kurta, palazzo and dupatta, hand block printed.',
    description:
      'Hand block printed in indigo on soft cotton, by a family workshop in Rajasthan. A straight kurta with side slits and deep pockets, a matching palazzo, and a mul dupatta. Small print irregularities are part of the process.',
    details: [
      'Set of three: kurta, palazzo and dupatta',
      'Kurta: straight cut, mandarin collar, side slits, two seam pockets',
      'Palazzo: drawstring waist, wide leg',
      'Dupatta: 2.2 m of cotton mul with a hand-knotted edge',
      'Hand block printed with natural dyes',
    ],
    care: [
      'First wash separately in cold water — natural dyes bleed a little',
      'Machine wash cold thereafter',
      'Dry in shade to protect the colour',
      'Warm iron',
    ],
    modelNote: 'Model is 5’6” and wears a size M.',
    images: [
      {
        src: '/images/products/noor-kurta-set-1.png',
        alt: 'Indigo hand block printed cotton kurta set with palazzo and dupatta',
      },
      {
        src: '/images/products/noor-kurta-set-2.png',
        alt: 'Noor kurta set styled with the dupatta draped over one shoulder',
      },
      {
        src: '/images/products/noor-kurta-set-3.png',
        alt: 'Close detail of the indigo hand block print on the Noor kurta',
      },
    ],
    badge: 'Bestseller',
    featured: true,
    inStock: true,
  },
  {
    slug: 'meher-angrakha-set',
    name: 'Meher Angrakha Set',
    sku: 'YM-KS-304',
    category: 'kurta-sets',
    price: 6890,
    colour: 'Terracotta',
    fabric: 'Chanderi silk cotton',
    sizes: ['S', 'M', 'L', 'XL'],
    summary: 'An angrakha kurta in chanderi, with churidar and dupatta.',
    description:
      'A modern angrakha: the cross-over front tied at the side, cut in chanderi that catches the light without shine. Comes with a churidar and a tissue dupatta with a fine zari border.',
    details: [
      'Set of three: angrakha kurta, churidar and dupatta',
      'Angrakha front with an inner tie and a side fastening',
      'Three-quarter sleeves with a piped cuff',
      'Cotton-lined bodice',
      'Dupatta: 2.3 m tissue with a 2 cm zari border',
    ],
    care: ['Dry clean only', 'Cool iron through a cloth', 'Store folded in muslin'],
    images: [
      {
        src: '/images/products/meher-angrakha-set-1.png',
        alt: 'Terracotta chanderi angrakha kurta set with churidar and tissue dupatta',
      },
      {
        src: '/images/products/meher-angrakha-set-2.png',
        alt: 'Detail of the angrakha cross-over front and side tie on the Meher set',
      },
      {
        src: '/images/products/meher-angrakha-set-3.png',
        alt: 'Close view of the zari border on the Meher dupatta',
      },
    ],
    featured: true,
    inStock: true,
  },
  {
    slug: 'saanjh-cotton-kurta',
    name: 'Saanjh Cotton Kurta',
    sku: 'YM-KS-307',
    category: 'kurta-sets',
    price: 2890,
    colour: 'Chalk',
    fabric: 'Cotton mul',
    sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
    summary: 'A single long kurta in cotton mul, with pin tucks.',
    description:
      'The kurta you reach for without thinking. Light cotton mul, a round neck finished with fine pin tucks, long side slits and real pockets. Sold on its own so you can pair it however you like.',
    details: [
      'Sold as a single kurta',
      'Round neck with hand-run pin tucks',
      'Long sleeves with a button cuff',
      'Side slits to the hip, two seam pockets',
      'Unlined; calf length',
    ],
    care: ['Machine wash cold', 'Line dry in shade', 'Warm iron'],
    images: [
      {
        src: '/images/products/saanjh-cotton-kurta-1.png',
        alt: 'Chalk white cotton mul kurta with pin tucks at the neckline',
      },
      {
        src: '/images/products/saanjh-cotton-kurta-2.png',
        alt: 'Saanjh cotton kurta worn over straight trousers',
      },
      {
        src: '/images/products/saanjh-cotton-kurta-3.png',
        alt: 'Detail of the pin tuck neckline on the Saanjh kurta',
      },
    ],
    inStock: true,
  },
  {
    slug: 'alba-organza-saree',
    name: 'Alba Organza Saree',
    sku: 'YM-SR-401',
    category: 'sarees',
    price: 8900,
    colour: 'Pearl',
    fabric: 'Silk organza',
    sizes: ['Free Size'],
    summary: 'A sheer organza saree with a hand-rolled edge and blouse piece.',
    description:
      'Silk organza in pearl, with a hand-rolled edge and nothing else — the fabric does the work. Falls into sharp pleats and holds them. Comes with an unstitched blouse piece in matching raw silk.',
    details: [
      '5.5 m saree with a hand-rolled edge',
      '0.8 m unstitched raw silk blouse piece',
      'Sheer — wear with a fitted petticoat',
      'Hand finished throughout',
    ],
    care: ['Dry clean only', 'Cool iron through a cloth', 'Store rolled, not folded'],
    images: [
      {
        src: '/images/products/alba-organza-saree-1.png',
        alt: 'Pearl silk organza saree draped with sharp pleats',
      },
      {
        src: '/images/products/alba-organza-saree-2.png',
        alt: 'Detail of the hand-rolled edge on the Alba organza saree',
      },
      {
        src: '/images/products/alba-organza-saree-3.png',
        alt: 'The Alba saree pallu falling over the shoulder',
      },
    ],
    badge: 'Limited',
    inStock: true,
  },
  {
    slug: 'vela-predraped-saree',
    name: 'Vela Pre-Draped Saree',
    sku: 'YM-SR-404',
    category: 'sarees',
    price: 11900,
    colour: 'Charcoal',
    fabric: 'Tissue silk blend',
    sizes: ['S', 'M', 'L', 'XL'],
    summary: 'A pre-draped saree that zips — ready in under a minute.',
    description:
      'All of the drape, none of the pinning. The pleats are stitched in place and the whole thing closes with a concealed side zip, so it goes on like a skirt. The pallu stays where you put it.',
    details: [
      'Pre-stitched pleats with a concealed side zip',
      'Attached pallu with a weighted inner hem',
      'Built-in petticoat lining',
      'Blouse not included',
      'Made to order — allow 7–10 working days',
    ],
    care: ['Dry clean only', 'Do not wring or twist', 'Hang on a wide hanger'],
    modelNote: 'Model is 5’8” and wears a size S.',
    images: [
      {
        src: '/images/products/vela-predraped-saree-1.png',
        alt: 'Charcoal tissue silk pre-draped saree with a concealed side zip',
      },
      {
        src: '/images/products/vela-predraped-saree-2.png',
        alt: 'Side view of the Vela pre-draped saree showing the stitched pleats',
      },
      {
        src: '/images/products/vela-predraped-saree-3.png',
        alt: 'Detail of the weighted pallu hem on the Vela saree',
      },
    ],
    featured: true,
    inStock: true,
    madeToOrder: true,
  },
  {
    slug: 'rosa-chikankari-set',
    name: 'Rosa Chikankari Set',
    sku: 'YM-OC-501',
    category: 'occasion',
    price: 14900,
    colour: 'Blush',
    fabric: 'Georgette with hand chikankari',
    sizes: ['S', 'M', 'L', 'XL'],
    summary: 'Hand chikankari on georgette, with sharara and dupatta.',
    description:
      'Hand chikankari worked in Lucknow over roughly 180 hours, in tonal thread on blush georgette. A straight kurta over a sharara, with a scalloped net dupatta. Made to order in your measurements.',
    details: [
      'Set of three: kurta, sharara and dupatta',
      'Hand chikankari in six stitch types, tonal thread',
      'Kurta: straight, boat neck, elbow sleeves, fully lined',
      'Sharara: elasticated waist, flared leg, lined',
      'Dupatta: scalloped net with a hand-finished edge',
      'Made to order — allow 2–3 weeks',
    ],
    care: [
      'Dry clean only, specifying hand embroidery',
      'Do not iron directly over the embroidery',
      'Store in the muslin bag provided',
    ],
    images: [
      {
        src: '/images/products/rosa-chikankari-set-1.png',
        alt: 'Blush georgette kurta with hand chikankari embroidery, sharara and net dupatta',
      },
      {
        src: '/images/products/rosa-chikankari-set-2.png',
        alt: 'Close detail of the tonal hand chikankari on the Rosa kurta',
      },
      {
        src: '/images/products/rosa-chikankari-set-3.png',
        alt: 'The Rosa sharara and scalloped net dupatta in full length',
      },
    ],
    badge: 'Limited',
    featured: true,
    inStock: true,
    madeToOrder: true,
  },
  {
    slug: 'zoya-sequin-lehenga',
    name: 'Zoya Sequin Lehenga',
    sku: 'YM-OC-504',
    category: 'occasion',
    price: 18900,
    colour: 'Antique gold',
    fabric: 'Hand-embellished tulle',
    sizes: ['S', 'M', 'L', 'XL'],
    summary: 'A hand-sequinned tulle lehenga with a corset blouse.',
    description:
      'Matte antique sequins hand-laid over tulle, so it moves and catches light without shouting. A boned corset blouse, a full lehenga with a 4 m sweep, and a tulle dupatta. Our most-requested reception piece.',
    details: [
      'Set of three: corset blouse, lehenga and dupatta',
      'Hand-laid matte sequins over soft tulle',
      'Blouse: boned, back hook-and-eye closure, padded cups',
      'Lehenga: 4 m sweep, canvas waistband, concealed zip and hook',
      'Dupatta: 2.5 m tulle with a sequinned border',
      'Made to order — allow 3–4 weeks',
    ],
    care: [
      'Dry clean only, specifying hand embellishment',
      'Never iron over the sequins',
      'Hang the lehenga from its waistband loops',
    ],
    images: [
      {
        src: '/images/products/zoya-sequin-lehenga-1.png',
        alt: 'Antique gold hand-sequinned tulle lehenga with a corset blouse',
      },
      {
        src: '/images/products/zoya-sequin-lehenga-2.png',
        alt: 'Movement shot of the Zoya lehenga showing the full sweep',
      },
      {
        src: '/images/products/zoya-sequin-lehenga-3.png',
        alt: 'Close detail of the hand-laid matte sequins on the Zoya lehenga',
      },
    ],
    featured: true,
    inStock: true,
    madeToOrder: true,
  },
  {
    slug: 'bianca-tiered-gown',
    name: 'Bianca Tiered Gown',
    sku: 'YM-OC-507',
    category: 'occasion',
    price: 16500,
    colour: 'Ivory',
    fabric: 'Silk-blend crepe and tulle',
    sizes: ['XS', 'S', 'M', 'L'],
    summary: 'A floor-length gown with three soft tiers.',
    description:
      'Built for a long evening. A fitted crepe bodice over three tiers of tulle that fall rather than flare, with a sweep that just clears the floor. Quiet from the front, dramatic when you turn.',
    details: [
      'Fitted crepe bodice with inner boning',
      'Three graduated tulle tiers',
      'Concealed back zip with a hook-and-eye top',
      'Fully lined; floor length',
      'Made to order — allow 2–3 weeks',
    ],
    care: ['Dry clean only', 'Steam the tiers; do not iron', 'Store on a padded hanger'],
    images: [
      {
        src: '/images/products/bianca-tiered-gown-1.png',
        alt: 'Ivory floor-length gown with a fitted crepe bodice and three tulle tiers',
      },
      {
        src: '/images/products/bianca-tiered-gown-2.png',
        alt: 'Back view of the Bianca gown showing the concealed zip',
      },
      {
        src: '/images/products/bianca-tiered-gown-3.png',
        alt: 'Detail of the graduated tulle tiers on the Bianca gown',
      },
    ],
    badge: 'New',
    inStock: true,
    madeToOrder: true,
  },
  {
    slug: 'giulia-poplin-blouse',
    name: 'Giulia Poplin Blouse',
    sku: 'YM-DR-113',
    category: 'dresses',
    price: 3290,
    colour: 'White',
    fabric: 'Mercerised cotton poplin',
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    summary: 'A crisp white blouse with a stand collar and full sleeves.',
    description:
      'The white shirt, done properly. Mercerised poplin with a slight sheen, a stand collar, and full sleeves gathered into a deep cuff. Sharp enough for work, soft enough for a Sunday.',
    details: [
      'Stand collar with a concealed placket',
      'Full sleeves gathered into a 7 cm cuff',
      'Back yoke with a single inverted pleat',
      'Straight hem, high hip length',
      'Relaxed fit',
    ],
    care: ['Machine wash cold', 'Line dry', 'Hot iron while damp'],
    images: [
      {
        src: '/images/products/giulia-poplin-blouse-1.png',
        alt: 'Crisp white cotton poplin blouse with a stand collar and full sleeves',
      },
      {
        src: '/images/products/giulia-poplin-blouse-2.png',
        alt: 'Side view of the Giulia blouse showing the gathered cuff',
      },
      {
        src: '/images/products/giulia-poplin-blouse-3.png',
        alt: 'Detail of the stand collar and concealed placket on the Giulia blouse',
      },
    ],
    inStock: true,
  },
  {
    slug: 'dalia-pleated-skirt',
    name: 'Dalia Pleated Skirt',
    sku: 'YM-CO-210',
    category: 'co-ords',
    price: 4590,
    compareAtPrice: 5490,
    colour: 'Olive',
    fabric: 'Tencel twill',
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    summary: 'A sunray-pleated midi in fluid tencel twill.',
    description:
      'Sunray pleats in a tencel twill that drapes like silk and washes like cotton. Sits at the natural waist and finishes mid-calf. Moves beautifully, and does not need ironing after every wear.',
    details: [
      'Sunray pleats, heat set',
      'Elasticated waistband with an inner drawcord',
      'Mid-calf length',
      'Half-lined',
      'True to size',
    ],
    care: ['Machine wash cold in a bag', 'Line dry; do not wring', 'Cool iron if needed'],
    images: [
      {
        src: '/images/products/dalia-pleated-skirt-1.png',
        alt: 'Olive tencel twill midi skirt with sunray pleats',
      },
      {
        src: '/images/products/dalia-pleated-skirt-2.png',
        alt: 'Movement shot of the Dalia pleated skirt',
      },
      {
        src: '/images/products/dalia-pleated-skirt-3.png',
        alt: 'Detail of the elasticated waistband on the Dalia skirt',
      },
    ],
    badge: 'Last few',
    inStock: true,
  },
  {
    slug: 'elena-silk-camisole',
    name: 'Elena Silk Camisole',
    sku: 'YM-DR-116',
    category: 'dresses',
    price: 3890,
    colour: 'Champagne',
    fabric: '100% mulberry silk',
    sizes: ['XS', 'S', 'M', 'L'],
    summary: 'A bias silk camisole that layers under everything.',
    description:
      'Pure mulberry silk, cut on the bias, with a straight neckline and French-seamed everywhere. Wear it alone in summer or under a blazer the rest of the year. Currently between batches.',
    details: [
      '100% mulberry silk, 19 momme',
      'Bias cut with French seams',
      'Straight neckline, fixed straps',
      'Side-seam vents at the hem',
      'Slim fit',
    ],
    care: ['Hand wash cold with a silk detergent', 'Dry flat in shade', 'Cool iron on the reverse'],
    images: [
      {
        src: '/images/products/elena-silk-camisole-1.png',
        alt: 'Champagne mulberry silk camisole with a straight neckline',
      },
      {
        src: '/images/products/elena-silk-camisole-2.png',
        alt: 'Elena silk camisole layered under a blazer',
      },
      {
        src: '/images/products/elena-silk-camisole-3.png',
        alt: 'Detail of the French seam and strap on the Elena camisole',
      },
    ],
    inStock: false,
  },
];

/* ------------------------------------------------------------------ */
/*  Derived helpers - no need to edit below this line                 */
/* ------------------------------------------------------------------ */

export function getProduct(slug: string): Product | undefined {
  return products.find((p) => p.slug === slug);
}

export function getCategory(id: string) {
  return categories.find((c) => c.id === id);
}

export function productsInCategory(id: CategoryId): Product[] {
  return products.filter((p) => p.category === id);
}

export const featuredProducts: Product[] = products.filter((p) => p.featured);

/** Price bounds across the catalogue, used to seed the price filter. */
export const priceRange = {
  min: Math.min(...products.map((p) => p.price)),
  max: Math.max(...products.map((p) => p.price)),
};

/** Sizes that actually exist in the catalogue, in display order. */
export const availableSizes: Size[] = ALL_SIZES.filter((size) =>
  products.some((p) => p.sizes.includes(size)),
);

/** Up to `limit` other products, same category first. */
export function relatedProducts(product: Product, limit = 4): Product[] {
  const sameCategory = products.filter(
    (p) => p.slug !== product.slug && p.category === product.category,
  );
  const rest = products.filter(
    (p) => p.slug !== product.slug && p.category !== product.category,
  );
  return [...sameCategory, ...rest].slice(0, limit);
}
