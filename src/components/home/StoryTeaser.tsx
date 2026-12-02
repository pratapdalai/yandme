import Link from 'next/link';

import { ArchFrame } from '@/components/ui/ArchFrame';
import { DiamondDivider } from '@/components/ui/Ornament';
import { Reveal } from '@/components/ui/Reveal';
import { Section } from '@/components/ui/Section';

export function StoryTeaser() {
  return (
    <Section tone="light" className="py-14 lg:py-24">
      <div className="shell">
        <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-20">
          {/* max-w on a phone is how the HEIGHT gets capped: the arch takes
                its height from its width through the ratio, so 40svh of
                width is 50svh of height at 4:5. Capping height directly
                would mean engaging ArchFrame's height mode, which also
                takes over the width and would shrink the desktop arch
                inside its column. */}
            <Reveal className="group mx-auto w-full max-w-[40svh] sm:max-w-md lg:mx-0">
            <ArchFrame
              src="/images/editorial/story-atelier.png"
              alt="The You & Me atelier, with cut pieces laid out on a work table"
              ratio="4 / 5"
              sizes="(min-width: 1024px) 40vw, 82vw"
            />
          </Reveal>

          <Reveal delay={120}>
            <p className="eyebrow surface-accent">Our story</p>
            <h2 className="display-md font-display mt-5">
              Two sisters, one{' '}
              <em className="surface-accent italic">cutting table</em>
            </h2>

            <DiamondDivider className="surface-accent mt-6" />

            <div className="surface-text mt-6 space-y-4 text-[1rem] leading-relaxed">
              <p>
                You &amp; Me began with a wardrobe problem. We wanted clothes that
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

            <Link href="/about" className="text-link tap mt-9 inline-block">
              Read our story
            </Link>
          </Reveal>
        </div>
      </div>
    </Section>
  );
}
