/* ==================================================================
 *  Y & ME - CUSTOMER POLICIES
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
          'In-stock pieces are dispatched from our studio within 3 to 5 working days. Pieces marked made to order are cut in your size once you confirm, which takes 2 to 4 weeks depending on the garment - the timeline is listed on each product page.',
          'We will send you a tracking link on WhatsApp as soon as your parcel leaves us.',
        ],
      },
      {
        heading: 'Shipping charges',
        list: [
          'Orders above ₹3,000 ship free anywhere in India.',
          'Below ₹3,000, a flat ₹120 applies.',
          'International shipping is quoted per order - message us on WhatsApp.',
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
          'Send us a photograph on WhatsApp within 48 hours of delivery and we will replace the piece or refund it in full, including shipping both ways. Natural variation in hand block prints, handloom weaves and hand embroidery is not a fault - it is how these fabrics are made.',
        ],
      },
    ],
  },
  {
    slug: 'privacy',
    title: 'Privacy Policy',
    summary: 'What we collect, why we collect it, and what we never do with it.',
    updated: 'November 2025',
    blocks: [
      {
        heading: 'What we collect',
        body: [
          'When you send an enquiry through the contact form we receive your name, your email address, your phone number if you give one, and your message. When you order through WhatsApp we hold the conversation, your delivery address and your order details so we can fulfil and ship it.',
        ],
      },
      {
        heading: 'Why we hold it',
        list: [
          'To answer your enquiry and advise on sizing.',
          'To process, pack and ship your order.',
          'To handle returns, exchanges and refunds.',
          'To send occasional updates about new pieces, only if you have asked for them.',
        ],
      },
      {
        heading: 'What we do not do',
        body: [
          'We do not sell your details, rent them, or pass them to anyone for advertising. We share them only with the people who have to see them to get your parcel to you - our courier partner and, where relevant, our payment provider.',
        ],
      },
      {
        heading: 'How long we keep it',
        body: [
          'Order records are kept for as long as Indian tax and accounting rules require. Enquiries that do not become orders are deleted within twelve months.',
        ],
      },
      {
        heading: 'Your choices',
        body: [
          'Write to us at the email address on our contact page and we will tell you what we hold about you, correct it, or delete it. If you are on our mailing list, every email we send has an unsubscribe link.',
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
          'Orders are placed over WhatsApp. An order is confirmed once we have acknowledged it and payment has cleared. Until then we may decline it - for example if a piece has just sold out, or if a price has been listed in error.',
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
