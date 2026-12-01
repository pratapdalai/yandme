import type { Metadata } from 'next';
import Link from 'next/link';

import { LookbookGrid } from '@/components/lookbook/LookbookGrid';
import { JsonLd } from '@/components/seo/JsonLd';
import { Reveal } from '@/components/ui/Reveal';
import { ArchFrame } from '@/components/ui/ArchFrame';
import { Seal } from '@/components/ui/Seal';
import { Section } from '@/components/ui/Section';
import { ArrowRightIcon } from '@/components/ui/Icons';
import { site } from '@/config/site';
import { looks, lookbookIntro } from '@/data/lookbook';
import { breadcrumbJsonLd } from '@/lib/seo';

export const metadata: Metadata = {
  title: `Lookbook — ${lookbookIntro.title}`,
  description: lookbookIntro.standfirst,
  alternates: { canonical: '/lookbook' },
  openGraph: {
    title: `Lookbook: ${lookbookIntro.title} — ${site.name}`,
    description: lookbookIntro.standfirst,
    url: '/lookbook',
    images: [
      {
        url: looks[0]?.src ?? '/images/og/og-default.png',
        width: 2000,
        height: 1250,
        alt: looks[0]?.alt ?? lookbookIntro.title,
      },
    ],
  },
};

export default function LookbookPage() {
  const [cover, ...plates] = looks;

  return (
    <>
      {/* Cover */}
      <Section tone="dark" className="overflow-hidden">
        <div className="shell py-12 lg:py-16">
          <div className="flex flex-col gap-10 lg:grid lg:grid-cols-[1fr_1fr] lg:items-center lg:gap-16">
            <div className="order-1 lg:order-2">
              {cover && (
                <div className="relative">
                  <ArchFrame
                    src={cover.src}
                    alt={cover.alt}
                    ratio="4 / 5"
                    sizes="(min-width: 1024px) 46vw, 100vw"
                    priority
                  />
                  <div className="absolute -bottom-6 -left-4 lg:-left-6">
                    <Seal text="Hand-finished · Bhubaneswar · Since 2021 · " />
                  </div>
                </div>
              )}
            </div>

            <div className="order-2 lg:order-1">
              <p className="eyebrow surface-accent">
                Lookbook &mdash; {lookbookIntro.season}
              </p>
              <h1 className="display-xl font-display mt-6">
                {lookbookIntro.title}
              </h1>
              <p className="mt-7 max-w-xl text-[1rem] leading-relaxed text-sage">
                {lookbookIntro.standfirst}
              </p>
            </div>
          </div>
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
            <Link href="/shop" className="text-link tap shrink-0">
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
                className="text-link tap"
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
