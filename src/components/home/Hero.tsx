import Link from 'next/link';

import { ArrowRightIcon } from '@/components/ui/Icons';
import { ArchFrame } from '@/components/ui/ArchFrame';
import { Seal } from '@/components/ui/Seal';
import { Section } from '@/components/ui/Section';
import { getSettings } from '@/lib/settings';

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
 *
 *  Every word and the photograph come from the settings, edited at
 *  /admin/settings/home. The measurements below do not: they are the
 *  result of looking at real screens, and the comments explaining
 *  them are the reason they must stay here rather than becoming a
 *  number in a form.
 * ================================================================== */

export async function Hero() {
  const { home } = await getSettings();

  return (
    <Section tone="dark" className="relative overflow-hidden">
      {/* Edge label, 1536px and up only.

          It is 35px wide and wants 24px of clearance from the screen
          edge, which needs 59px of gutter. The shell gives 56px from
          1024px and 72px from 1536px, so below 1536 it cannot have
          both: at left-7 it ran 7px INTO the standfirst at 1280, 1366
          and 1440. That was found by looking at the live site, not
          here - the local checks after A13 were at 1440 and read as
          clear because the label had not wrapped yet.

          So it appears where it actually fits. A flourish that
          overlaps the copy is worse than one that waits for a wider
          screen.

          sage rather than sage-deep - the colour the brief asked for
          is 3.29:1 here, under AA at 11px. */}
      <span
        className="edge-label absolute left-7 top-1/2 hidden -translate-y-1/2 2xl:block"
        aria-hidden="true"
      >
        {home.heroEdgeLabel}
      </span>

      {/* Shorter than it was. With the arch deriving its height from a
          700px column, the hero ran past 900px and on a 1366x768 laptop
          - the commonest screen in India - the arch was cut off, the
          seal was invisible and the gold marquee sat 227px below the
          fold. Nobody scrolls to find out a shop has a marquee. */}
      <div className="shell py-10 lg:py-12">
        <div className="flex flex-col gap-10 lg:grid lg:grid-cols-[5fr_7fr] lg:items-center lg:gap-10">
          {/* Arch - first on a phone, second on a desktop */}
          {/* Centred on a phone, flush right from 1024px up, so the
              arch's right edge lands on the same line as the header's
              WhatsApp button and the content edge below it. Centred in
              its column it stopped 171px short at 1280 and 216px short
              at 1920, which read as the page having two different
              right margins. */}
          <div className="order-1 flex justify-center lg:order-2 lg:justify-end">
            {/* This wrapper is the arch's own box, so the seal and the
                look number hang off the ARCH rather than off the whole
                column. Anchored to the column they drifted into the
                empty gap beside it and read as floating debris. */}
            <div className="relative">
              <ArchFrame
                src={home.heroImageSrc}
                alt={home.heroImageAlt}
                /* Sized so the eyebrow, headline, standfirst AND the
                 * button all fit above the fold on a 390x844 phone,
                 * which they did not: the button finished 39px past it
                 * at 390 and 52px past it at 360.
                 *
                 * Note the brief asks for a cap of 50vh / 420px. That
                 * would make the arch BIGGER here, not smaller - at these
                 * widths it is 102vw that binds, not the height, because
                 * the arch is 4:5 and the screen is narrow. 85vw is the
                 * term that actually moves, and the measured budget is
                 * 315px at 360 and 359px at 390.
                 *
                 *   46svh  - still the binding term on a short, wide
                 *            screen such as a phone in landscape
                 *   420px  - the ceiling the brief asks for
                 *   82vw   - what decides it on a portrait phone, and it
                 *            also leaves the seal below enough margin
                 *            to overhang into without reaching the edge */
                height="min(46svh, 420px, 82vw)"
                ratio="4 / 5"
                sizes="(min-width: 1024px) 34vw, 80vw"
                priority
              />

              {/* Above the arch and flush with its right edge, rather
                  than 12px outside it. Outside is now outside the
                  content column too, since the arch sits on that edge. */}
              <p className="font-display absolute -top-7 right-0 text-[0.9375rem] italic text-gold">
                {home.heroLookNumber}
              </p>

              {/* Overlapping the arch's lower-left corner, half on the
                  photograph and half on the emerald. The dark disc
                  behind the type is what lets it work on both. */}
              {/* The arch is centred, so how far the seal may overhang
                  depends on the margin beside it. At 82vw that margin is
                  about 32px on a 360px screen, so -left-2 keeps the seal
                  clear of the 20px gutter while still sitting on the
                  arch's corner. At -left-7 it finished about 1px from the
                  screen edge. */}
              <div className="absolute -bottom-7 -left-2 sm:-left-7">
                <Seal text={home.heroSealText} size={84} />
              </div>
            </div>
          </div>

          {/* Type */}
          <div className="order-2 lg:order-1">
            <p className="eyebrow surface-accent">{home.heroEyebrow}</p>

            {/* Two spans, not a <br>. The break was already explicit;
                what was not was that each half had to stay on its own
                line, and between 1024 and 1270 the first half did not.
                A span per line is what .display-hero can hold with
                white-space: nowrap. */}
            <h1 className="display-hero font-display mt-6">
              <span>
                {home.heroLineOne}{' '}
                <em className="surface-accent italic">
                  {home.heroLineOneAccent}
                </em>
              </span>
              <span>
                {home.heroLineTwo}{' '}
                <em className="surface-accent italic">
                  {home.heroLineTwoAccent}
                </em>
              </span>
            </h1>

            <p className="mt-7 max-w-md text-[1rem] leading-relaxed text-sage">
              {home.heroLede}
            </p>

            <div className="mt-9 flex flex-col items-start gap-5 sm:flex-row sm:items-center sm:gap-7">
              <Link
                href={home.heroPrimaryHref}
                className="btn-primary tap w-full sm:w-auto"
              >
                {home.heroPrimaryLabel}
                <ArrowRightIcon className="btn-arrow h-3.5 w-3.5" />
              </Link>
              <Link href={home.heroSecondaryHref} className="text-link">
                {home.heroSecondaryLabel}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </Section>
  );
}
