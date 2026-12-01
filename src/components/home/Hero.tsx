import Link from 'next/link';

import { ArrowRightIcon } from '@/components/ui/Icons';
import { ArchFrame } from '@/components/ui/ArchFrame';
import { Seal } from '@/components/ui/Seal';
import { Section } from '@/components/ui/Section';

/* ==================================================================
 *  Editorial hero
 *  ------------------------------------------------------------------
 *  Type on the left, an arched image on the right, and a turning seal
 *  overlapping its lower corner.
 *
 *  On a phone the arch comes first and the headline follows, because
 *  the image is what makes someone keep scrolling; on a desktop the
 *  headline leads. That is a source order change at a breakpoint, done
 *  with flex ordering rather than two copies of the markup - one copy
 *  means one place to fix anything.
 *
 *  Nothing here is wrapped in Reveal: it is above the fold, and
 *  content above the fold should never start invisible.
 * ================================================================== */

export function Hero() {
  return (
    <Section tone="dark" className="relative overflow-hidden">
      {/* Edge label, desktop only. sage rather than sage-deep - the
          colour the brief asked for is 3.29:1 here, under AA at 11px. */}
      <span
        className="edge-label absolute left-4 top-1/2 hidden -translate-y-1/2 xl:block"
        aria-hidden="true"
      >
        Vol. II &mdash; Wedding Season 2026
      </span>

      <div className="shell py-12 lg:py-20">
        <div className="flex flex-col gap-10 lg:grid lg:grid-cols-[1.05fr_1fr] lg:items-center lg:gap-16">
          {/* Arch - first on a phone, second on a desktop */}
          <div className="relative order-1 lg:order-2">
            <ArchFrame
              src="/images/hero/hero-primary.png"
              alt="A model in a gold-bordered silk organza drape, photographed in morning light"
              ratio="4 / 5"
              sizes="(min-width: 1024px) 46vw, 100vw"
              priority
            />

            <p className="font-display absolute -top-1 right-2 text-[0.9375rem] italic text-gold lg:right-4">
              no. 07
            </p>

            {/* Overlaps the lower-left corner of the arch */}
            <div className="absolute -bottom-6 -left-4 lg:-left-6">
              <Seal text="Hand-finished · Bhubaneswar · Since 2021 · " />
            </div>
          </div>

          {/* Type */}
          <div className="order-2 lg:order-1">
            <p className="eyebrow surface-accent">The festive edit</p>

            <h1 className="display-xl font-display mt-6">
              Woven in <em className="surface-accent italic">gold.</em>
              <br />
              Worn by <em className="surface-accent italic">you.</em>
            </h1>

            <p className="mt-7 max-w-md text-[1rem] leading-relaxed text-sage">
              Kanchi temple borders, silk organza and hand-set zari, cut in
              small batches at our studio and finished by hand.
            </p>

            <div className="mt-9 flex flex-col items-start gap-5 sm:flex-row sm:items-center sm:gap-7">
              <Link
                href="/collections/occasion"
                className="btn-primary tap w-full sm:w-auto"
              >
                Shop the edit
                <ArrowRightIcon className="btn-arrow h-3.5 w-3.5" />
              </Link>
              <Link href="/lookbook" className="text-link tap">
                View lookbook
              </Link>
            </div>
          </div>
        </div>
      </div>
    </Section>
  );
}
