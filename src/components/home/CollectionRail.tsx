import Image from 'next/image';
import Link from 'next/link';

import { SectionHeading } from '@/components/ui/SectionHeading';
import { Reveal } from '@/components/ui/Reveal';
import { getCategories } from '@/db/queries/catalogue';

export async function CollectionRail() {
  const categories = await getCategories();

  return (
    <section className="py-14 lg:py-14">
      <div className="shell">
        <SectionHeading
          eyebrow="Collections"
          title="Find your way in"
          action={{ label: 'Shop everything', href: '/shop' }}
        />
      </div>

      {/* Edge-to-edge scroll on phones, an even grid from large up */}
      {/* Matches .shell's max width and gutters so the rail lines up
          with the heading above it on wide screens. */}
      <Reveal className="mx-auto mt-10 w-full max-w-[102rem] lg:mt-14">
        <ul className="rail gap-3 px-5 sm:px-8 lg:grid lg:grid-cols-5 lg:gap-4 lg:overflow-visible lg:px-14 2xl:px-[4.5rem]">
          {categories.map((category) => (
            <li
              key={category.id}
              className="w-[68vw] sm:w-[40vw] lg:w-auto"
            >
              <Link href={`/collections/${category.id}`} className="group block">
                <div className="media media-zoom aspect-[4/5]">
                  <Image
                    src={category.image}
                    alt=""
                    fill
                    sizes="(min-width: 1024px) 19vw, (min-width: 640px) 40vw, 68vw"
                    loading="lazy"
                    className="object-cover"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-noir/55 to-transparent"
                  />
                  <h3 className="font-display absolute bottom-4 left-4 right-4 text-[1.375rem] text-porcelain">
                    {category.label}
                  </h3>
                </div>
                <p className="mt-3 pr-4 text-[0.8125rem] leading-relaxed text-stone">
                  {category.blurb}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      </Reveal>
    </section>
  );
}
