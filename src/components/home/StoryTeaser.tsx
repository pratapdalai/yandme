import Image from 'next/image';
import Link from 'next/link';

import { ArrowRightIcon } from '@/components/ui/Icons';
import { Reveal } from '@/components/ui/Reveal';

export function StoryTeaser() {
  return (
    <section className="py-14 lg:py-24">
      <div className="shell">
        <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-20">
          {/* Imagery - a tall plate with a smaller one overlapping it */}
          <Reveal className="relative">
            <div className="media aspect-[4/5] w-[82%]">
              <Image
                src="/images/editorial/story-atelier.png"
                alt="The Y & ME atelier, with cut pieces laid out on a work table"
                fill
                sizes="(min-width: 1024px) 40vw, 82vw"
                loading="lazy"
                className="object-cover"
              />
            </div>
            <div className="media absolute bottom-[-2.5rem] right-0 aspect-[4/3] w-[48%] border-[6px] border-porcelain lg:bottom-[-3.5rem]">
              <Image
                src="/images/editorial/story-fabric.png"
                alt="Folded lengths of linen and chanderi in the studio fabric library"
                fill
                sizes="(min-width: 1024px) 22vw, 48vw"
                loading="lazy"
                className="object-cover"
              />
            </div>
          </Reveal>

          {/* Copy */}
          <Reveal delay={120} className="mt-14 lg:mt-0">
            <p className="eyebrow text-sienna">Our story</p>
            <h2 className="display-md font-display mt-5">
              Two sisters, one cutting table
            </h2>
            <div className="mt-6 space-y-4 text-[0.9375rem] leading-relaxed text-graphite">
              <p>
                Y &amp; ME began with a wardrobe problem. We wanted clothes that
                felt like the ones we saw in Milan and Florence - unhurried,
                beautifully cut, quiet - made from the fabrics we grew up
                around, and priced for people who actually work for a living.
              </p>
              <p>
                So we started making them. Everything is cut in small batches at
                our studio, finished by hand, and checked by one of us before it
                is packed. If a piece does not sit right, it does not leave.
              </p>
            </div>

            <Link
              href="/about"
              className="eyebrow link-sweep mt-9 inline-flex items-center gap-2"
            >
              Read the full story
              <ArrowRightIcon className="h-3.5 w-3.5" />
            </Link>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
