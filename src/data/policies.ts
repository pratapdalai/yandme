/* ==================================================================
 *  You & Me - CUSTOMER POLICIES
 *  ------------------------------------------------------------------
 *  Plain starting drafts for the three pages every commercial store
 *  needs. Edit the wording to match how you actually operate, and
 *  have a lawyer read the privacy and terms pages before you take
 *  real orders.
 *
 *  Each `body` entry is one paragraph. A `list` block renders as a
 *  bulleted list.
 * ================================================================== */

export type PolicyBlock =
  | { heading: string; body: string[] }
  | { heading: string; list: string[] };

export type Policy = {
  slug: string;
  title: string;
  summary: string;
  /** Shown as "Last updated". Format it however you like. */
  updated: string;
  blocks: PolicyBlock[];
};

export const policies: Policy[] = [
  {
    slug: 'shipping-returns',
    title: 'Shipping & Returns',
    summary:
      'How long your order takes, what it costs, and what to do if something is not right.',
    updated: 'November 2025',
    blocks: [
      {
        heading: 'Dispatch',
        body: [
          'In-stock pieces are dispatched from our studio within 3 to 5 working days. Pieces marked made to order are cut in your size once you confirm, which takes 2 to 4 weeks depending on the garment — the timeline is listed on each product page.',
          'We will send you a tracking link on WhatsApp as soon as your parcel leaves us.',
        ],
      },
      {
        heading: 'Shipping charges',
        list: [
          'Orders above ₹3,000 ship free anywhere in India.',
          'Below ₹3,000, a flat ₹120 applies.',
          'International shipping is quoted per order — message us on WhatsApp.',
        ],
      },
      {
        heading: 'Delivery times',
        body: [
          'Metro cities usually take 2 to 4 days after dispatch. The rest of India takes 4 to 7 days. Remote pin codes can take a little longer, and festival weeks slow everything down.',
        ],
      },
      {
        heading: 'Returns & exchanges',
        body: [
          'You can return or exchange an unworn piece within 7 days of delivery, as long as the tags are intact and it comes back in its original packaging. Message us on WhatsApp with your order details and we will arrange a pickup where our courier serves your pin code.',
          'Refunds are issued to the original payment method within 7 working days of the piece reaching us and passing a quality check.',
        ],
      },
      {
        heading: 'What we cannot take back',
        list: [
          'Made-to-order and custom-measurement pieces, unless there is a fault.',
          'Pieces that have been worn, washed, altered or had their tags removed.',
          'Anything damaged after delivery.',
        ],
      },
      {
        heading: 'If something arrives faulty',
        body: [
          'Send us a photograph on WhatsApp within 48 hours of delivery and we will replace the piece or refund it in full, including shipping both ways. Natural variation in hand block prints, handloom weaves and hand embroidery is not a fault — it is how these fabrics are made.',
        ],
      },
    ],
  },
  {
    slug: 'privacy',
    title: 'Privacy Policy',
    summary:
      'What we collect, why we collect it, how long we keep it, and how to make us delete it.',
    updated: 'December 2026',
    blocks: [
      {
        heading: 'The short version',
        body: [
          'We collect what an order needs and nothing else. We do not sell your details, we do not run advertising trackers, and you can ask us to show you or delete what we hold at any time, free, using the form at /privacy-request.',
        ],
      },
      {
        heading: 'What we collect, and why',
        list: [
          'Your name, delivery address and mobile number \u2014 to make, pack and deliver your order, and to talk to you about it on WhatsApp.',
          'Your email address, if you give one \u2014 to send your order confirmation.',
          'What you wrote in the contact form \u2014 to answer you.',
          'Your email address on the mailing list \u2014 only if you ticked the box asking for it, which is never ticked for you.',
          'Technical information your browser sends with every request, such as your IP address \u2014 used to keep the site up and to stop automated abuse, not to profile you.',
        ],
      },
      {
        heading: 'What we do not do',
        body: [
          'We do not sell your details, rent them, or pass them to anyone for advertising. There are no advertising or analytics trackers on this site. We share your details only with the people who must see them to get your parcel to you \u2014 our courier \u2014 and, when an online payment is used, our payment provider.',
        ],
      },
      {
        heading: 'How long we keep it',
        list: [
          'Enquiries: twelve months, then deleted automatically.',
          'Order and invoice records: as long as Indian tax and accounting law requires. We cannot delete these early, even if you ask \u2014 but we can remove your name and address from them.',
          'Mailing list: until you unsubscribe.',
          'Requests you make under this policy: two years, so we can show the request was answered.',
          'Abandoned baskets: thirty days.',
        ],
      },
      {
        heading: 'Your rights',
        body: [
          'Under the Digital Personal Data Protection Act 2023 you can ask us to show you what we hold about you, correct it, or delete it, and you can withdraw consent you have given. Use the form at /privacy-request, or write to the address below. It is free and we answer within thirty days.',
          'If you are not satisfied with how we handled a request, you can raise a grievance with us using the same form, and you can complain to the Data Protection Board of India.',
        ],
      },
      {
        heading: 'What deletion actually means',
        body: [
          'We remove your name, email, phone number and address from our customer and order records, and delete your enquiries and your mailing list entry outright. The order itself \u2014 what was bought, for how much, and when \u2014 stays, because tax law requires us to keep invoice records. It no longer has your name on it.',
        ],
      },
      {
        heading: 'Keeping it safe',
        body: [
          'Traffic to this site is encrypted. Admin accounts use strong password hashing, short-lived sessions and optional two-factor authentication. Payment credentials are encrypted before storage with a key held outside the database. Access to customer data is limited to the people who run the shop, and what they do with it is logged.',
        ],
      },
      {
        heading: 'Cookies',
        body: [
          'We set a cookie to remember what is in your bag, one to remember a recent order so the confirmation page opens, and one for the admin login. There are no advertising or analytics cookies, so there is no consent banner to click away.',
        ],
      },
      {
        heading: 'Who to contact',
        body: [
          'Write to us using the form at /privacy-request, or at the email address on our contact page. Our registered details and the name of the person who handles data questions are at the bottom of every page.',
        ],
      },
    ],
  },
  {
    slug: 'terms',
    title: 'Terms of Use',
    summary: 'The basics of buying from us and using this website.',
    updated: 'November 2025',
    blocks: [
      {
        heading: 'Orders',
        body: [
          'Orders are placed over WhatsApp. An order is confirmed once we have acknowledged it and payment has cleared. Until then we may decline it — for example if a piece has just sold out, or if a price has been listed in error.',
        ],
      },
      {
        heading: 'Prices',
        body: [
          'All prices are in Indian rupees and include applicable GST. Shipping is shown separately. We may change prices at any time, but never after an order is confirmed.',
        ],
      },
      {
        heading: 'Colour and fabric',
        body: [
          'We photograph every piece as faithfully as we can, but screens differ, and hand block printing, handloom weaving and hand embroidery each carry natural variation. Small differences between the photograph and the garment in your hands are expected.',
        ],
      },
      {
        heading: 'Images and text',
        body: [
          'The photographs, product descriptions and design of this site belong to us. Please do not reproduce them commercially without asking first.',
        ],
      },
      {
        heading: 'Governing law',
        body: [
          'These terms are governed by the laws of India, and any dispute falls to the courts of Odisha.',
        ],
      },
    ],
  },
];

export function getPolicy(slug: string): Policy | undefined {
  return policies.find((p) => p.slug === slug);
}
