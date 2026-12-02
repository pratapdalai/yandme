import Image from 'next/image';
import Link from 'next/link';

import type { CategoryView } from '@/db/queries/catalogue';

/* ==================================================================
 *  CollectionSwitcher
 *  ------------------------------------------------------------------
 *  Lives in the dark header of /shop and every collection page, and
 *  fills space that was otherwise a piece count duplicating the one
 *  in the toolbar below.
 *
 *  Desktop: a row of small arched tiles. Mobile: a scrolling row of
 *  chips, because five 72px arches at 375px would be unreadable.
 *  The current collection is marked with a solid gold border rather
 *  than being removed from the row, so the row never reflows as you
 *  move between collections.
 * ================================================================== */

export function CollectionSwitcher({
  categories,
  activeId,
}: {
  categories: CategoryView[];
  /** Undefined on /shop, where no collection is current. */
  activeId?: string;
}) {
  return (
    <>
      {/* Desktop: arches */}
      <ul className="hidden items-start gap-4 lg:flex">
        {categories.map((category) => {
          const active = category.id === activeId;
          return (
            <li key={category.id} className="w-[72px]">
              <Link
                href={`/collections/${category.id}`}
                aria-current={active ? 'page' : undefined}
                className="group block"
              >
                <span
                  className={`arch-frame block p-[3px] transition-colors duration-300 ${
                    active ? 'border-gold' : 'border-emerald-line'
                  }`}
                >
                  <span
                    className="arch-media block"
                    style={{ aspectRatio: '3 / 4' }}
                  >
                    <Image
                      src={category.image}
                      alt=""
                      fill
                      sizes="72px"
                      className="object-cover"
                    />
                  </span>
                </span>
                <span
                  className={`label-whole mt-2 block text-center text-[0.8125rem] uppercase leading-tight tracking-[0.12em] transition-colors duration-300 ${
                    active ? 'text-gold' : 'text-sage group-hover:text-gold'
                  }`}
                >
                  {category.label}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>

      {/* Mobile: chips */}
      <ul /* -mx-5 pulls the row out of the shell so it can bleed right;
             .rail puts the gutter back on the inside, and its
             scroll-padding matches. Mixing rail-flush with px-5 here
             gave padding 20px and scroll-padding 0, so the snap pulled
             the first chip back to the screen edge - the exact bug the
             gutter variable exists to prevent. */
        className="rail -mx-5 gap-2 lg:hidden">
        {categories.map((category) => {
          const active = category.id === activeId;
          return (
            <li key={category.id}>
              <Link
                href={`/collections/${category.id}`}
                aria-current={active ? 'page' : undefined}
                className={`inline-flex min-h-11 items-center whitespace-nowrap rounded-full border px-4 text-[0.8125rem] transition-colors duration-300 ${
                  active
                    ? 'border-gold text-gold'
                    : 'border-emerald-line text-porcelain'
                }`}
              >
                {category.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
