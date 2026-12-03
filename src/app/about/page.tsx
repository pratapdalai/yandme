import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';

import { JsonLd } from '@/components/seo/JsonLd';
import { ArchFrame } from '@/components/ui/ArchFrame';
import { ArrowRightIcon } from '@/components/ui/Icons';
import { PageHeader } from '@/components/ui/PageHeader';
import { Section } from '@/components/ui/Section';
import { Reveal } from '@/components/ui/Reveal';
import { breadcrumbJsonLd } from '@/lib/seo';
import { getSettings } from '@/lib/settings';

/* ==================================================================
 *  Our story
 *  ------------------------------------------------------------------
 *  Every word and both photographs come from the settings, edited at
 *  /admin/settings/about. src/config/site.ts holds the defaults, so an
 *  empty settings table still renders the page the site shipped with
 *  rather than a page of blanks.
 *
 *  The SHAPE stays here: the arch frame, the alternating timeline
 *  spine, the reveal timings, the pairing of a heading with its
 *  italic accent. That split is the point - the wording is a
 *  shopkeeper's to change, the layout is not, and nothing typed into
 *  a textarea can break the page.
 * ================================================================== */

export async function generateMetadata(): Promise<Metadata> {
  const { about, brandName } = await getSettings();

  return {
    title: about.eyebrow,
    description: about.metaDescription,
    alternates: { canonical: '/about' },
    openGraph: {
      title: `${about.eyebrow} — ${brandName}`,
      description: about.metaDescription,
      url: '/about',
      images: [
        {
          url: about.portraitSrc,
          width: 1200,
          height: 1600,
          alt: about.portraitAlt,
        },
      ],
    },
  };
}

export default async function AboutPage() {
  const { about } = await getSettings();

  return (
    <>
      <PageHeader
        compact
        eyebrow={about.eyebrow}
        title={about.title}
        accent={about.titleAccent}
        lede={about.lede}
        crumbs={[{ name: about.eyebrow, path: '/about' }]}
      />

      {/* Opening spread */}
      <section className="shell py-14">
        <Reveal className="grid gap-10 lg:grid-cols-[1fr_1.1fr] lg:gap-16">
            {/* 37.5svh of width is 50svh of height at 3:4 - see the note
                in StoryTeaser for why the cap is on the width rather than
                the height. */}
          <ArchFrame
              className="mx-auto w-full max-w-[37.5svh] sm:max-w-none"
            src={about.portraitSrc}
            alt={about.portraitAlt}
            ratio="3 / 4"
            sizes="(min-width: 1024px) 45vw, 100vw"
            priority
          />

          <div className="lg:pt-10">
            <div className="max-w-[68ch] space-y-5 text-[1.0625rem] leading-relaxed text-graphite">
              <blockquote className="border-l-2 border-sienna pl-6">
                <p className="font-display text-[1.625rem] italic leading-[1.3] text-ink lg:text-[1.875rem]">
                  {about.quote}
                </p>
              </blockquote>
              {about.paragraphs.map((paragraph, index) => (
                <p key={index}>{paragraph}</p>
              ))}
            </div>

            {/* The pair that used to sit here is gone. It was
                repeated verbatim at the foot of the page, and two
                identical calls to action on one page means neither
                is the call. The one at the end stays. */}
          </div>
        </Reveal>
      </section>

      {/* Principles */}
      <Section tone="dark" className="py-14 lg:py-20">
        <div className="shell">
          <Reveal>
            <p className="eyebrow surface-accent">{about.principlesEyebrow}</p>
            <h2 className="display-md font-display mt-5 max-w-xl">
              {about.principlesTitle}{' '}
              <em className="surface-accent italic">
                {about.principlesAccent}
              </em>
            </h2>
          </Reveal>

          <ul className="mt-12 grid gap-10 sm:grid-cols-2 lg:gap-x-16 lg:gap-y-14">
            {about.principles.map((principle, index) => (
              <Reveal
                as="li"
                key={`${principle.title}-${index}`}
                delay={(index % 2) * 90}
                className="flex gap-6"
              >
                <p className="font-display shrink-0 text-[2.5rem] italic leading-none text-gold">
                  {String(index + 1).padStart(2, '0')}
                </p>
                <div>
                  <h3 className="font-display text-[1.375rem]">
                    {principle.title}
                  </h3>
                  <p className="mt-3 text-[0.9375rem] leading-relaxed text-sage">
                    {principle.body}
                  </p>
                </div>
              </Reveal>
            ))}
          </ul>
        </div>
      </Section>

      {/* Full-bleed detail */}
      <Reveal className="relative h-[46svh] min-h-[320px] w-full overflow-hidden lg:h-[62svh]">
        <Image
          src={about.detailSrc}
          alt={about.detailAlt}
          fill
          sizes="100vw"
          loading="lazy"
          className="object-cover"
        />
      </Reveal>

      {/* Timeline */}
      <section className="shell py-14 lg:py-14">
        <Reveal>
          <p className="eyebrow text-sienna">{about.timelineEyebrow}</p>
          <h2 className="display-md font-display mt-5">
            {about.timelineTitle}{' '}
            <em className="surface-accent italic">{about.timelineAccent}</em>
          </h2>
        </Reveal>

          {/* A centred spine on desktop, with entries alternating
              either side of it; one column with the line down the
              left on mobile, where there is no room to alternate.

              The line is what makes this read as a sequence rather
              than a table, so it is drawn once as a single element
              instead of as a border on each row.

              Sienna, not gold: this band is ivory, where gold is
              about 1.5:1. --surface-accent resolves to sienna here
              and gold on the dark bands, which is the same rule the
              prices follow. */}
          <ol className="relative mt-12">
            <span
              aria-hidden="true"
              className="absolute bottom-2 left-[6px] top-2 w-px bg-sienna/40 lg:left-1/2 lg:-translate-x-1/2"
            />
            {about.timeline.map((entry, index) => {
              const leftSide = index % 2 === 0;
              return (
                <Reveal
                  as="li"
                  key={`${entry.year}-${index}`}
                  delay={index * 70}
                  className={`relative pb-10 pl-8 last:pb-0 lg:w-1/2 lg:pb-12 ${
                    leftSide
                      ? 'lg:pl-0 lg:pr-12 lg:text-right'
                      : 'lg:ml-auto lg:pl-12'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`absolute top-[0.4rem] block h-[7px] w-[7px] rotate-45 bg-sienna ${
                      leftSide
                        ? 'left-[2.5px] lg:left-auto lg:-right-[3.5px]'
                        : 'left-[2.5px] lg:-left-[3.5px]'
                    }`}
                  />
                  <p className="eyebrow text-sienna">{entry.year}</p>
                  <p className="mt-2 text-[1.0625rem] leading-relaxed text-graphite">
                    {entry.text}
                  </p>
                </Reveal>
              );
            })}
          </ol>

        <div className="mt-14 flex flex-col items-start gap-5 sm:flex-row sm:items-center sm:gap-7">
          <Link href="/shop" className="btn-primary tap">
            Shop the collection
            <ArrowRightIcon className="btn-arrow h-3.5 w-3.5" />
          </Link>
          <Link href="/contact" className="text-link">
            Talk to us
          </Link>
        </div>
      </section>

      <JsonLd
        data={breadcrumbJsonLd([{ name: about.eyebrow, path: '/about' }])}
      />
    </>
  );
}
