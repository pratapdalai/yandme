import Image from 'next/image';

import { InstagramIcon } from '@/components/ui/Icons';
import { EditorialHeading } from '@/components/ui/EditorialHeading';
import { Section } from '@/components/ui/Section';
import { Reveal } from '@/components/ui/Reveal';
import { site } from '@/config/site';
import { getSettings } from '@/lib/settings';

/* Cream, not emerald.
 *
 * The lookbook teaser above this is dark, so the page ended on two
 * emerald bands back to back and the join between them was invisible -
 * one long dark run with a grid of photographs somewhere in it. The
 * section alternates now, which is also what every other pair on the
 * page does.
 *
 * Nothing else here changed: the heading, the link and the hairlines
 * all read --surface-* from the Section rather than naming a colour,
 * so the gold that was right on emerald becomes sienna on cream by
 * itself. That is the whole reason those variables exist. */
export async function InstagramSection() {
  const { lookbook } = await getSettings();

  return (
    <Section tone="light" className="py-14 lg:py-20">
      <div className="shell">
        <EditorialHeading
          eyebrow="Instagram"
          eyebrowRules
          title="Worn by"
          accent="you"
          lede="New pieces, fittings and the odd behind-the-scenes mess, posted as it happens."
          action={
            <a
              href={site.instagram.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-link"
            >
              @{site.instagram.handle}
            </a>
          }
        />
      </div>

      {/* Matches .shell's max width and gutters. */}
      <Reveal className="mx-auto mt-10 w-full max-w-[var(--shell-max)] lg:mt-14">
        <ul className="rail gap-2 lg:grid lg:grid-cols-6 lg:gap-3 lg:overflow-visible">
          {lookbook.instagram.map((post) => (
            <li key={post.src} className="w-[42vw] sm:w-[28vw] lg:w-auto">
              <a
                href={post.href || site.instagram.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group block"
                aria-label={`${post.alt} — open Instagram`}
              >
                <div className="media media-zoom aspect-square">
                  <Image
                    src={post.src}
                    alt={post.alt}
                    fill
                    sizes="(min-width: 1024px) 16vw, (min-width: 640px) 28vw, 42vw"
                    loading="lazy"
                    className="object-cover"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 flex items-center justify-center bg-noir/0 text-porcelain opacity-0 transition-all duration-500 ease-[var(--ease-luxe)] group-hover:bg-noir/35 group-hover:opacity-100"
                  >
                    <InstagramIcon className="h-6 w-6" />
                  </div>
                </div>
              </a>
            </li>
          ))}
        </ul>
      </Reveal>
    </Section>
  );
}
