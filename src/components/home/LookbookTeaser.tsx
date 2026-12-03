import Image from 'next/image';
import Link from 'next/link';

import { EditorialHeading } from '@/components/ui/EditorialHeading';
import { Reveal } from '@/components/ui/Reveal';
import { Section } from '@/components/ui/Section';
import { getSettings } from '@/lib/settings';

/* ==================================================================
 *  Lookbook teaser
 *  ------------------------------------------------------------------
 *  Three plates in an asymmetric grid, each with its look number set
 *  in italic gold. The middle plate is taller and offset downward, so
 *  the row reads as a spread rather than a carousel of thumbnails.
 * ================================================================== */

export async function LookbookTeaser() {
  const { lookbook } = await getSettings();
  const selection = lookbook.looks.slice(0, 3);
  if (selection.length < 3) return null;

  return (
    <Section tone="dark" className="py-14 lg:py-20">
      <div className="shell">
        <EditorialHeading
          eyebrow="Lookbook"
          eyebrowRules
          title={`${lookbook.season} —`}
          accent={lookbook.title}
        />

        {/* A swipe row on a phone, the staggered grid from 640px up.
 
            Three full-width 3:4 plates stacked is about two and a half
            screens of lookbook on a 390px phone before the button that
            opens the actual lookbook. As a rail they are one screen,
            and the partial fourth edge is what says there is more.
 
            One element, two layouts: .rail sets flex and overflow,
            sm:grid puts both back. The negative right margin lets the
            row run into the shell's gutter so the next plate is cut by
            the screen edge rather than by the page margin, which is
            what reads as "swipe me". */}
        <div className="rail rail-flush no-scrollbar -mr-5 mt-10 gap-5 pr-5 sm:mr-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:pr-0 lg:mt-14 lg:gap-7">
          {selection.map((look, index) => (
            <Reveal
              key={look.id}
              delay={index * 90}
              /* The middle plate drops and the last one rises, which is
                 what stops three equal images reading as a filmstrip. */
              className={`w-[76vw] shrink-0 sm:w-auto ${
                index === 1
                  ? 'sm:mt-10 lg:mt-16'
                  : index === 2
                    ? 'sm:-mt-4 lg:-mt-8'
                    : ''
              }`}
            >
              <Link href="/lookbook" className="group block">
                <div className="media media-zoom aspect-[3/4] w-full">
                  <Image
                    src={look.src}
                    alt={look.alt}
                    fill
                    sizes="(min-width: 640px) 31vw, 76vw"
                    loading="lazy"
                    className="object-cover"
                  />
                </div>
                <p className="font-display mt-3 text-[0.9375rem] italic text-gold">
                  no. {look.id}
                </p>
                <p className="mt-1 text-[0.875rem] leading-relaxed text-sage">
                  {look.title}
                </p>
              </Link>
            </Reveal>
          ))}
        </div>

        {/* .btn-primary, which a dark Section already turns gold.
            This was .btn-offset-on-dark - the 3px offset shadow that
            belongs to "Add to bag" and nothing else. The loudest
            affordance on the site was pointing at a photo gallery. */}
        <div className="mt-12 flex justify-center">
          <Link href="/lookbook" className="btn-primary">
            Open the lookbook
          </Link>
        </div>
      </div>
    </Section>
  );
}
