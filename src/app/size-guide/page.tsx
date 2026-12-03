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

      {/* Three rows, where there used to be a table and then a
          two-column grid.
 
          The table is capped at 720px, which is right - four columns
          of two-digit numbers stretched across a 1320px shell put
          Size and Hip so far apart that reading across a row needed a
          finger on the screen. But it left the other 40% of the row
          empty, and the drawing that belongs beside it was parked at
          the bottom of the left-hand column at 256px wide, under a
          list it was meant to be read with. Meanwhile "Between
          sizes?" was the other half of a two-column grid, so it
          stretched to whatever height the left column reached and
          carried its own emptiness.
 
          Row 1 table + drawing. Row 2 the three steps, in three
          columns. Row 3 the ask, full width and only as tall as its
          own content. On a phone they stack in that same order, which
          is also the order someone reads them in. */}
      <section className="shell py-14">
        {/* Row 1 */}
        <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,720px)_1fr] lg:gap-16">
          {/* min-w-0, or the table takes the page with it.
 
              A grid item's min-width is `auto`, so a single-column
              track is sized to its content's MIN-content width - and
              the table inside carries min-w-[30rem] so its four
              columns stay readable, with an overflow-x-auto wrapper to
              scroll it. As a grid item that wrapper could no longer
              shrink below 480px, so the 320px phone got a 500px
              document and the whole page scrolled sideways instead of
              just the table. It was a plain block in normal flow
              before this row existed, where min-width: auto does not
              apply. */}
          <Reveal className="min-w-0">
            <SizeTable rows={SIZE_ROWS} />
          </Reveal>

          {/* The 01/02/03 on the drawing are the same three numbers
              as the steps below it, so it needs no caption. 320px is
              its own viewBox height - drawn at 1:1 it needs no
              scaling and the 1px strokes stay 1px. */}
          <Reveal delay={100} className="flex justify-center lg:justify-start">
            <MeasureDiagram className="h-[320px] w-auto max-w-full" />
          </Reveal>
        </div>

        {/* Row 2 */}
        <Reveal className="mt-16">
          <h2 className="display-sm font-display">How to measure</h2>
          <ul className="mt-8 grid gap-8 sm:grid-cols-3 sm:gap-10">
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
        </Reveal>

        {/* Row 3 */}
        <Reveal
          delay={100}
          className="mt-16 border border-line/70 bg-bone/40 p-8 lg:p-10"
        >
          <div className="lg:flex lg:items-center lg:justify-between lg:gap-12">
            <div className="max-w-[60ch]">
              <h2 className="font-display text-[1.625rem]">
                Between sizes?{' '}
                <em className="surface-accent italic">Just ask.</em>
              </h2>
              <p className="mt-4 text-[0.875rem] leading-relaxed text-graphite">
                Send us your three measurements on WhatsApp and we will tell
                you which size to take for that particular piece - a wrap
                dress and a fitted column do not behave the same way.
              </p>
              <p className="mt-3 text-[0.875rem] leading-relaxed text-graphite">
                For made-to-order pieces we can cut to your measurements at no
                extra cost, including sleeve and hem lengths.
              </p>
            </div>
            <a
              href={generalEnquiryLink('sizing')}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-primary tap mt-8 shrink-0 lg:mt-0"
            >
              <WhatsAppIcon className="h-4 w-4" />
              Ask {site.name} about sizing
            </a>
          </div>
        </Reveal>
      </section>

      <JsonLd
        data={breadcrumbJsonLd([{ name: 'Size guide', path: '/size-guide' }])}
      />
    </>
  );
}
