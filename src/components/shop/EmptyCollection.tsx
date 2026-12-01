import Link from 'next/link';

import { ArchFrame } from '@/components/ui/ArchFrame';
import { WhatsAppIcon } from '@/components/ui/Icons';
import { Section } from '@/components/ui/Section';
import type { CategoryView } from '@/db/queries/catalogue';
import { whatsappLinkFor } from '@/lib/settings';

/* ==================================================================
 *  EmptyCollection
 *  ------------------------------------------------------------------
 *  A collection page with nothing in it.
 *
 *  Shown instead of the browser, not above it, so there is no empty
 *  toolbar and no ivory band with a filter sidebar filtering nothing.
 *  The one useful action here is made-to-order, so that is the button,
 *  with the collection named in the prefilled message - otherwise the
 *  studio receives "hi" and has to ask what it is about.
 * ================================================================== */

export function EmptyCollection({
  category,
  whatsappNumber,
  brandName,
}: {
  category: CategoryView;
  whatsappNumber: string;
  brandName: string;
}) {
  const link = whatsappLinkFor(
    whatsappNumber,
    `Hi ${brandName}! I'd like to ask about made-to-order ${category.label.toLowerCase()}.`,
  );

  return (
    <Section tone="light" as="div">
      <div className="shell py-16 lg:py-24">
        <div className="mx-auto grid max-w-4xl items-center gap-12 lg:grid-cols-[0.8fr_1fr] lg:gap-16">
          <ArchFrame
            src={category.image}
            alt=""
            ratio="3 / 4"
            sizes="(min-width: 1024px) 32vw, 80vw"
          />

          <div>
            <h2 className="display-md font-display">
              The {category.label.toLowerCase()} edit{' '}
              <em className="surface-accent italic">arrives soon.</em>
            </h2>
            <p className="mt-5 max-w-md text-[1rem] leading-relaxed text-graphite">
              We make occasion pieces to order &mdash; tell us what you have in
              mind.
            </p>

            <div className="mt-9 flex flex-col items-start gap-5 sm:flex-row sm:items-center sm:gap-7">
              <a
                href={link}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-primary tap"
              >
                <WhatsAppIcon className="h-4 w-4" />
                Ask about made-to-order
              </a>
              <Link href="/shop" className="text-link tap">
                Browse every piece
              </Link>
            </div>
          </div>
        </div>
      </div>
    </Section>
  );
}
