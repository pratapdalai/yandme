import Image from 'next/image';

import { InstagramIcon } from '@/components/ui/Icons';
import { EditorialHeading } from '@/components/ui/EditorialHeading';
import { Section } from '@/components/ui/Section';
import { Reveal } from '@/components/ui/Reveal';
import { site } from '@/config/site';
import { instagramPosts } from '@/data/lookbook';

export function InstagramSection() {
  return (
    <Section tone="dark" className="py-14 lg:py-20">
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
              className="text-link tap"
            >
              @{site.instagram.handle}
            </a>
          }
        />
      </div>

      {/* Matches .shell's max width and gutters. */}
      <Reveal className="mx-auto mt-10 w-full max-w-[102rem] lg:mt-14">
        <ul className="rail gap-2 px-5 sm:px-8 lg:grid lg:grid-cols-6 lg:gap-3 lg:overflow-visible lg:px-14 2xl:px-[4.5rem]">
          {instagramPosts.map((post) => (
            <li key={post.src} className="w-[42vw] sm:w-[28vw] lg:w-auto">
              <a
                href={post.href ?? site.instagram.url}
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
