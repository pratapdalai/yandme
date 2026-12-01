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

      {/* Shorter than it was. With the arch deriving its height from a
          700px column, the hero ran past 900px and on a 1366x768 laptop
          - the commonest screen in India - the arch was cut off, the
          seal was invisible and the gold marquee sat 227px below the
          fold. Nobody scrolls to find out a shop has a marquee. */}
      <div className="shell py-10 lg:py-12">
        <div className="flex flex-col gap-10 lg:grid lg:grid-cols-[1.05fr_1fr] lg:items-center lg:gap-16">
          {/* Arch - first on a phone, second on a desktop */}
          <div className="order-1 flex justify-center lg:order-2 lg:justify-end">
            {/* This wrapper is the arch's own box, so the seal and the
                look number hang off the ARCH rather than off the whole
                column. Anchored to the column they drifted into the
                empty gap beside it and read as floating debris. */}
            <div className="relative">
              <ArchFrame
                src="/images/hero/hero-primary.png"
                alt="A model in a gold-bordered silk organza drape, photographed in morning light"
                /* Three caps, each doing one job:
                 *   54svh  - the hero, seal and marquee all fit one
                 *            screen, which they did not before
                 *   500px  - stops it ballooning on a tall monitor
                 *   102vw  - width is height x 0.8, so this keeps the
                 *            arch inside the gutters on a phone
                 *
                 * The first version capped on 42vw alone, which read
                 * as "a bit under half the width" on a laptop and
                 * shrank the arch to 131px on a 390px phone. */
                height="min(54svh, 500px, 102vw)"
                ratio="4 / 5"
                sizes="(min-width: 1024px) 34vw, 80vw"
                priority
              />

              <p className="font-display absolute -top-2 -right-3 text-[0.9375rem] italic text-gold">
                no. 07
              </p>

              {/* Overlapping the arch's lower-left corner, half on the
                  photograph and half on the emerald. The dark disc
                  behind the type is what lets it work on both. */}
              <div className="absolute -bottom-7 -left-7">
                <Seal
                  text="Hand-finished · Bhubaneswar · Since 2021 · "
                  size={84}
                />
              </div>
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
