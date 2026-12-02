import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';

import { JsonLd } from '@/components/seo/JsonLd';
import { ArchFrame } from '@/components/ui/ArchFrame';
import { ArrowRightIcon } from '@/components/ui/Icons';
import { PageHeader } from '@/components/ui/PageHeader';
import { Section } from '@/components/ui/Section';
import { Reveal } from '@/components/ui/Reveal';
import { site } from '@/config/site';
import { breadcrumbJsonLd } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'Our story',
  description:
    'You & Me is a small Indian womenswear label run by two sisters — clothes cut in small batches, finished by hand, and priced for people who work for a living.',
  alternates: { canonical: '/about' },
  openGraph: {
    title: `Our story — ${site.name}`,
    description:
      'A small Indian womenswear label run by two sisters. Cut in small batches, finished by hand.',
    url: '/about',
    images: [
      {
        url: '/images/editorial/about-portrait.png',
        width: 1200,
        height: 1600,
        alt: 'The founders of You & Me in the studio',
      },
    ],
  },
};

const PRINCIPLES = [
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
];

const TIMELINE = [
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
];

export default function AboutPage() {
  return (
    <>
      <PageHeader
        compact
        eyebrow="Our story"
        title="Two sisters, one"
        accent="cutting table"
        lede="We started You & Me because we could not find the clothes we wanted at a price we could justify. So we learned to make them."
        crumbs={[{ name: 'Our story', path: '/about' }]}
      />

      {/* Opening spread */}
      <section className="shell py-14">
        <Reveal className="grid gap-10 lg:grid-cols-[1fr_1.1fr] lg:gap-16">
            {/* 37.5svh of width is 50svh of height at 3:4 - see the note
                in StoryTeaser for why the cap is on the width rather than
                the height. */}
          <ArchFrame
              className="mx-auto w-full max-w-[37.5svh] sm:max-w-none"
            src="/images/editorial/about-portrait.png"
            alt="The founders of You & Me at work in the studio"
            ratio="3 / 4"
            sizes="(min-width: 1024px) 45vw, 100vw"
            priority
          />

          <div className="lg:pt-10">
            <div className="max-w-[68ch] space-y-5 text-[1.0625rem] leading-relaxed text-graphite">
              <blockquote className="border-l-2 border-sienna pl-6">
                <p className="font-display text-[1.625rem] italic leading-[1.3] text-ink lg:text-[1.875rem]">
                  We wanted clothes that felt like Milan and were made like
                  India.
                </p>
              </blockquote>
              <p>
                One of us had spent a decade in and out of fabric markets; the
                other had spent it watching her sister come home with cloth and
                no idea what to do with it. In 2021 we made three dresses on a
                dining table in Bhubaneswar. People asked where they could buy
                them. We said we would get back to them, and then we had to work
                out how.
              </p>
              <p>
                The brief has not changed since. Fluid, unfussy shapes that hold
                their line. Fabric you want to keep touching. Finishing you only
                notice when it is missing. And no part of the process where
                someone is being squeezed so the price can drop.
              </p>
              <p>
                Everything you see here was cut in our studio, checked by one of
                us, and folded into its bag by hand. If a piece does not sit
                right, it does not leave.
              </p>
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
            <p className="eyebrow surface-accent">How we work</p>
            <h2 className="display-md font-display mt-5 max-w-xl">
              Four things we will{' '}
              <em className="surface-accent italic">not trade away</em>
            </h2>
          </Reveal>

          <ul className="mt-12 grid gap-10 sm:grid-cols-2 lg:gap-x-16 lg:gap-y-14">
            {PRINCIPLES.map((principle, index) => (
              <Reveal
                as="li"
                key={principle.title}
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
          src="/images/editorial/about-detail.png"
          alt="Hand finishing a hem at the You & Me studio"
          fill
          sizes="100vw"
          loading="lazy"
          className="object-cover"
        />
      </Reveal>

      {/* Timeline */}
      <section className="shell py-14 lg:py-14">
        <Reveal>
          <p className="eyebrow text-sienna">So far</p>
          <h2 className="display-md font-display mt-5">
            A short <em className="surface-accent italic">history</em>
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
            {TIMELINE.map((entry, index) => {
              const leftSide = index % 2 === 0;
              return (
                <Reveal
                  as="li"
                  key={entry.year}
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
          <Link href="/contact" className="text-link tap">
            Talk to us
          </Link>
        </div>
      </section>

      <JsonLd data={breadcrumbJsonLd([{ name: 'Our story', path: '/about' }])} />
    </>
  );
}
