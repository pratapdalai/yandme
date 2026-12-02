import type { Metadata } from 'next';

import { JsonLd } from '@/components/seo/JsonLd';
import { WhatsAppIcon } from '@/components/ui/Icons';
import { PageHeader } from '@/components/ui/PageHeader';
import { MeasureDiagram } from '@/components/ui/MeasureDiagram';
import { Reveal } from '@/components/ui/Reveal';
import { SizeTable } from '@/components/ui/SizeTable';
import { site } from '@/config/site';
import { HOW_TO_MEASURE, SIZE_ROWS } from '@/data/sizing';
import { breadcrumbJsonLd } from '@/lib/seo';
import { generalEnquiryLink } from '@/lib/whatsapp';

export const metadata: Metadata = {
  title: 'Size guide',
  description:
    'You & Me measurements in inches and centimetres, how to measure yourself, and what to do if you are between sizes.',
  alternates: { canonical: '/size-guide' },
};

export default function SizeGuidePage() {
  return (
    <>
      <PageHeader
        compact
        eyebrow="Fit"
        title="Find your"
        accent="fit"
        lede="These are body measurements, not garment measurements — the ease is already built into each piece. Every product page tells you whether that style runs close or relaxed."
        crumbs={[{ name: 'Size guide', path: '/size-guide' }]}
      />

      <section className="shell py-14">
        <Reveal>
          <SizeTable rows={SIZE_ROWS} />
        </Reveal>

        {/* How to measure */}
        <div className="mt-16 grid gap-10 lg:grid-cols-[1fr_1fr] lg:gap-20">
          <Reveal>
            <h2 className="display-sm font-display">How to measure</h2>
            <ul className="mt-8 space-y-7">
              {HOW_TO_MEASURE.map((item, index) => (
                <li key={item.title} className="flex gap-5">
                  <span className="font-display shrink-0 text-[2rem] italic leading-none text-sienna">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span>
                    <span className="block text-[0.9375rem]">{item.title}</span>
                    <span className="mt-1 block text-[0.875rem] leading-relaxed text-stone">
                      {item.body}
                    </span>
                  </span>
                </li>
              ))}
            </ul>

              {/* The drawing sits under the list rather than beside
                  it: the numbers only make sense read together, and
                  side by side in a half-width column they end up far
                  enough apart to be two separate things. */}
              <MeasureDiagram className="mt-10 h-auto w-full max-w-[16rem]" />
          </Reveal>

          <Reveal delay={100} className="border border-line/70 bg-bone/40 p-8">
            <h2 className="font-display text-[1.625rem]">
              Between sizes?{' '}
              <em className="surface-accent italic">Just ask.</em>
            </h2>
            <p className="mt-4 text-[0.875rem] leading-relaxed text-graphite">
              Send us your three measurements on WhatsApp and we will tell you
              which size to take for that particular piece - a wrap dress and a
              fitted column do not behave the same way.
            </p>
            <p className="mt-3 text-[0.875rem] leading-relaxed text-graphite">
              For made-to-order pieces we can cut to your measurements at no
              extra cost, including sleeve and hem lengths.
            </p>
            <a
              href={generalEnquiryLink('sizing')}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-primary tap mt-8"
            >
              <WhatsAppIcon className="h-4 w-4" />
              Ask {site.name} about sizing
            </a>
          </Reveal>
        </div>
      </section>

      <JsonLd
        data={breadcrumbJsonLd([{ name: 'Size guide', path: '/size-guide' }])}
      />
    </>
  );
}
