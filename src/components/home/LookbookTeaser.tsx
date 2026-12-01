import Image from 'next/image';
import Link from 'next/link';

import { EditorialHeading } from '@/components/ui/EditorialHeading';
import { Reveal } from '@/components/ui/Reveal';
import { Section } from '@/components/ui/Section';
import { looks } from '@/data/lookbook';

/* ==================================================================
 *  Lookbook teaser
 *  ------------------------------------------------------------------
 *  Three plates in an asymmetric grid, each with its look number set
 *  in italic gold. The middle plate is taller and offset downward, so
 *  the row reads as a spread rather than a carousel of thumbnails.
 * ================================================================== */

export function LookbookTeaser() {
  const selection = looks.slice(0, 3);
  if (selection.length < 3) return null;

  return (
    <Section tone="dark" className="py-14 lg:py-20">
      <div className="shell">
        <EditorialHeading
          eyebrow="Lookbook"
          eyebrowRules
          title="Volume I —"
          accent="Quiet Light"
        />

        <div className="mt-10 grid gap-5 sm:grid-cols-3 lg:mt-14 lg:gap-7">
          {selection.map((look, index) => (
            <Reveal
              key={look.id}
              delay={index * 90}
              /* The middle plate drops and the last one rises, which is
                 what stops three equal images reading as a filmstrip. */
              className={
                index === 1
                  ? 'sm:mt-10 lg:mt-16'
                  : index === 2
                    ? 'sm:-mt-4 lg:-mt-8'
                    : ''
              }
            >
              <Link href="/lookbook" className="group block">
                <div className="media media-zoom aspect-[3/4] w-full">
                  <Image
                    src={look.src}
                    alt={look.alt}
                    fill
                    sizes="(min-width: 640px) 31vw, 100vw"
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

        <div className="mt-12 flex justify-center">
          <Link href="/lookbook" className="btn-offset-on-dark tap">
            Open the lookbook
          </Link>
        </div>
      </div>
    </Section>
  );
}
