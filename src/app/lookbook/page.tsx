import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';

import { LookbookGrid } from '@/components/lookbook/LookbookGrid';
import { JsonLd } from '@/components/seo/JsonLd';
import { Reveal } from '@/components/ui/Reveal';
import { Section } from '@/components/ui/Section';
import { ArrowRightIcon } from '@/components/ui/Icons';
import { site } from '@/config/site';
import { breadcrumbJsonLd } from '@/lib/seo';
import { getSettings } from '@/lib/settings';

export async function generateMetadata(): Promise<Metadata> {
  const { lookbook, brandName } = await getSettings();
  const first = lookbook.looks[0];

  return {
    title: `Lookbook — ${lookbook.title}`,
    description: lookbook.standfirst,
    alternates: { canonical: '/lookbook' },
    openGraph: {
      title: `Lookbook: ${lookbook.title} — ${brandName}`,
      description: lookbook.standfirst,
      url: '/lookbook',
      images: [
        {
          url: first?.src ?? '/images/og/og-default.png',
          width: first?.width ?? 2000,
          height: first?.height ?? 1250,
          alt: first?.alt ?? lookbook.title,
        },
      ],
    },
  };
}

export default async function LookbookPage() {
  const { lookbook } = await getSettings();
  const lookbookIntro = lookbook;
  /* Every plate, including the first.
   *
   * This used to destructure `[cover, ...plates]` and pass only the
   * rest to the grid, left over from when the page opened on the
   * first plate. The cover is its own photograph now - coverSrc
   * above - so the first plate was being dropped and the page showed
   * nine of ten. Harmless while this list lived in a file only a
   * developer edited; a trap once someone can add a plate in the
   * admin, save, and not find it on the page. */
  const plates = lookbook.looks;

  return (
    <>
        {/* Cover.

            This was the home hero rebuilt: the same portrait arch,
            the same turning seal, the same split grid. Two pages
            opening on the same composition makes the second one
            feel like the first one loaded twice.

            A lookbook opens on a plate. One wide landscape image,
            full width, with the title sitting on it - which is what
            the cover of a printed lookbook does, and the reason the
            eyebrow and standfirst can stay exactly as they were. */}
        <Section tone="dark" as="div" className="relative">
          <div className="relative h-[58svh] max-h-[560px] min-h-[320px] w-full overflow-hidden">
            <Image
              src={lookbook.coverSrc}
              alt={lookbook.coverAlt}
              fill
              sizes="100vw"
              loading="eager"
              fetchPriority="high"
              className="object-cover"
            />

            {/* Cream type on a photograph is only legible by luck, so
                the gradient is doing real work rather than decorating
                - it is what makes the contrast predictable whatever
                the final photograph turns out to be. */}
            <div
              aria-hidden="true"
              className="absolute inset-0"
              style={{
                backgroundImage:
                  'linear-gradient(to top, color-mix(in srgb, var(--color-emerald-night) 88%, transparent) 0%, color-mix(in srgb, var(--color-emerald-night) 55%, transparent) 38%, transparent 72%)',
              }}
            />

            <div className="shell absolute inset-x-0 bottom-0 pb-10 lg:pb-14">
              <p className="eyebrow surface-accent">
                Lookbook &mdash; {lookbookIntro.season}
              </p>
              <h1 className="display-xl font-display mt-4 text-porcelain">
                {lookbookIntro.title}
              </h1>
            </div>
          </div>

          <div className="shell py-10 lg:py-12">
            <p className="max-w-2xl text-[1rem] leading-relaxed text-sage">
              {lookbookIntro.standfirst}
            </p>
          </div>
        </Section>

      {/* The rest of the page stays on emerald - a lookbook that
          changes surface halfway down stops being one spread. */}
      <Section tone="dark">
        {/* Credits */}
        <div className="shell py-12 lg:py-16">
          <Reveal className="flex flex-col gap-6 border-b border-emerald-line/60 pb-10 md:flex-row md:items-end md:justify-between">
            <ul className="space-y-1 text-[0.8125rem] uppercase tracking-[0.16em] text-sage">
              {lookbookIntro.credits.map((credit) => (
                <li key={credit}>{credit}</li>
              ))}
            </ul>
            <Link href="/shop" className="text-link shrink-0">
              Shop the collection
            </Link>
          </Reveal>
        </div>

        {/* Plates */}
        <div className="shell pb-10">
          <LookbookGrid looks={plates} />
        </div>

        {/* Tail */}
        <div className="shell py-14 text-center lg:py-20">
          <Reveal>
            <p className="eyebrow surface-accent">Volume II</p>
            <h2 className="display-md font-display mx-auto mt-5 max-w-2xl">
              On the <em className="surface-accent italic">cutting table</em>
            </h2>
            <p className="mx-auto mt-5 max-w-md text-[0.9375rem] leading-relaxed text-sage">
              Follow along on Instagram, or ask us what is coming. We usually
              tell people on the list first.
            </p>
            <div className="mt-9 flex flex-col items-center justify-center gap-5 sm:flex-row sm:gap-7">
              <Link href="/shop" className="btn-primary tap">
                Shop current pieces
                <ArrowRightIcon className="btn-arrow h-3.5 w-3.5" />
              </Link>
              <a
                href={site.instagram.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-link"
              >
                @{site.instagram.handle}
              </a>
            </div>
          </Reveal>
        </div>
      </Section>

      <JsonLd
        data={breadcrumbJsonLd([{ name: 'Lookbook', path: '/lookbook' }])}
      />
    </>
  );
}
