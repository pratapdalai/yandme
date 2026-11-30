import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';

import { LookbookGrid } from '@/components/lookbook/LookbookGrid';
import { JsonLd } from '@/components/seo/JsonLd';
import { Reveal } from '@/components/ui/Reveal';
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
      <section className="hero-offset relative isolate flex min-h-[72svh] items-end overflow-hidden bg-ink text-porcelain lg:min-h-[82svh]">
        {cover && (
          <Image
            src={cover.src}
            alt={cover.alt}
            fill
            priority
            fetchPriority="high"
            sizes="100vw"
            className="-z-10 object-cover"
          />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-gradient-to-t from-noir/80 via-noir/25 to-noir/40"
        />

        <div className="shell w-full pb-14 pt-28 lg:pb-20">
          <p className="eyebrow fade-in text-porcelain/75">
            Lookbook &mdash; {lookbookIntro.season}
          </p>
          <h1
            className="display-lg font-display mt-5 text-shadow-soft"
            style={{ animation: 'rise-in 0.9s var(--ease-luxe) 0.1s both' }}
          >
            {lookbookIntro.title}
          </h1>
          <p
            className="mt-6 max-w-xl text-[0.9375rem] leading-relaxed text-porcelain/85"
            style={{ animation: 'rise-in 0.9s var(--ease-luxe) 0.22s both' }}
          >
            {lookbookIntro.standfirst}
          </p>
        </div>
      </section>

      {/* Credits */}
      <div className="shell py-12 lg:py-16">
        <Reveal className="flex flex-col gap-6 border-b border-line/70 pb-10 md:flex-row md:items-end md:justify-between">
          <ul className="space-y-1 text-[0.8125rem] text-stone">
            {lookbookIntro.credits.map((credit) => (
              <li key={credit}>{credit}</li>
            ))}
          </ul>
          <Link href="/shop" className="btn btn-outline shrink-0">
            Shop the collection
          </Link>
        </Reveal>
      </div>

      {/* Plates */}
      <div className="shell pb-10">
        <LookbookGrid looks={plates} />
      </div>

      {/* Tail */}
      <section className="shell py-20 text-center lg:py-28">
        <Reveal>
          <p className="eyebrow text-sienna">Volume II</p>
          <h2 className="display-md font-display mx-auto mt-5 max-w-2xl">
            The next one is on the cutting table
          </h2>
          <p className="mx-auto mt-5 max-w-md text-[0.9375rem] leading-relaxed text-graphite">
            Follow along on Instagram, or ask us what is coming. We usually
            tell people on the list first.
          </p>
          <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link href="/shop" className="btn btn-solid">
              Shop current pieces
            </Link>
            <a
              href={site.instagram.url}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-outline"
            >
              @{site.instagram.handle}
            </a>
          </div>
        </Reveal>
      </section>

      <JsonLd
        data={breadcrumbJsonLd([{ name: 'Lookbook', path: '/lookbook' }])}
      />
    </>
  );
}
