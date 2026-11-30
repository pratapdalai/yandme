import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';

import { JsonLd } from '@/components/seo/JsonLd';
import { PageHeader } from '@/components/ui/PageHeader';
import { Reveal } from '@/components/ui/Reveal';
import { site } from '@/config/site';
import { breadcrumbJsonLd } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'Our story',
  description:
    'Y & ME is a small Indian womenswear label run by two sisters - clothes cut in small batches, finished by hand, and priced for people who work for a living.',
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
        alt: 'The founders of Y & ME in the studio',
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
        eyebrow="About"
        title="Two sisters, one cutting table"
        lede="We started Y & ME because we could not find the clothes we wanted at a price we could justify. So we learned to make them."
        crumbs={[{ name: 'About', path: '/about' }]}
      />

      {/* Opening spread */}
      <section className="shell">
        <Reveal className="grid gap-10 lg:grid-cols-[1fr_1.1fr] lg:gap-16">
          <div className="media aspect-[3/4]">
            <Image
              src="/images/editorial/about-portrait.png"
              alt="The founders of Y & ME at work in the studio"
              fill
              sizes="(min-width: 1024px) 45vw, 100vw"
              priority
              className="object-cover"
            />
          </div>

          <div className="lg:pt-10">
            <div className="space-y-5 text-[0.9375rem] leading-relaxed text-graphite">
              <p className="font-display text-[1.5rem] leading-[1.3] text-ink lg:text-[1.75rem]">
                We wanted clothes that felt like Milan and were made like India.
              </p>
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

            <div className="mt-10 flex flex-col gap-3 sm:flex-row">
              <Link href="/shop" className="btn btn-solid">
                Shop the collection
              </Link>
              <Link href="/contact" className="btn btn-outline">
                Talk to us
              </Link>
            </div>
          </div>
        </Reveal>
      </section>

      {/* Principles */}
      <section className="shell py-20 lg:py-28">
        <Reveal>
          <p className="eyebrow text-sienna">How we work</p>
          <h2 className="display-md font-display mt-5 max-w-xl">
            Four things we will not trade away
          </h2>
        </Reveal>

        <ul className="mt-12 grid gap-10 sm:grid-cols-2 lg:gap-x-16 lg:gap-y-14">
          {PRINCIPLES.map((principle, index) => (
            <Reveal as="li" key={principle.title} delay={(index % 2) * 90}>
              <p className="eyebrow text-stone">
                {String(index + 1).padStart(2, '0')}
              </p>
              <h3 className="font-display mt-3 text-[1.375rem]">
                {principle.title}
              </h3>
              <p className="mt-3 text-[0.875rem] leading-relaxed text-graphite">
                {principle.body}
              </p>
            </Reveal>
          ))}
        </ul>
      </section>

      {/* Full-bleed detail */}
      <Reveal className="relative h-[46svh] min-h-[320px] w-full overflow-hidden lg:h-[62svh]">
        <Image
          src="/images/editorial/about-detail.png"
          alt="Hand finishing a hem at the Y & ME studio"
          fill
          sizes="100vw"
          loading="lazy"
          className="object-cover"
        />
      </Reveal>

      {/* Timeline */}
      <section className="shell py-20 lg:py-28">
        <Reveal>
          <p className="eyebrow text-sienna">So far</p>
          <h2 className="display-md font-display mt-5">A short history</h2>
        </Reveal>

        <ol className="mt-12 border-t border-line/70">
          {TIMELINE.map((entry, index) => (
            <Reveal
              as="li"
              key={entry.year}
              delay={index * 70}
              className="grid gap-2 border-b border-line/70 py-7 sm:grid-cols-[8rem_1fr] sm:gap-8"
            >
              <p className="eyebrow pt-1 text-sienna">{entry.year}</p>
              <p className="max-w-2xl text-[0.9375rem] leading-relaxed text-graphite">
                {entry.text}
              </p>
            </Reveal>
          ))}
        </ol>
      </section>

      <JsonLd data={breadcrumbJsonLd([{ name: 'About', path: '/about' }])} />
    </>
  );
}
