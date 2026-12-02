import Link from 'next/link';

import { ArchFrame } from '@/components/ui/ArchFrame';
import { EditorialHeading } from '@/components/ui/EditorialHeading';
import { Reveal } from '@/components/ui/Reveal';
import { Section } from '@/components/ui/Section';
import { getCategories, getProducts } from '@/db/queries/catalogue';
import { formatPrice } from '@/lib/format';

/* ==================================================================
 *  Shop by collection
 *  ------------------------------------------------------------------
 *  Five arched tiles. The "from" price under each one is the real
 *  minimum of what is in that category right now, not a number typed
 *  into a config file - so it cannot quietly go wrong when a piece is
 *  added, discounted or sold out.
 *
 *  Scroll-snaps sideways on a phone and becomes a five-column grid
 *  from large up.
 * ================================================================== */

export async function CollectionRail() {
  const [categories, products] = await Promise.all([
    getCategories(),
    getProducts(),
  ]);

  const cheapestIn = new Map<string, number>();
  for (const product of products) {
    if (!product.category) continue;
    const current = cheapestIn.get(product.category);
    if (current === undefined || product.pricePaise < current) {
      cheapestIn.set(product.category, product.pricePaise);
    }
  }

  return (
    <Section tone="dark" className="py-14 lg:py-20">
      <div className="shell">
        <EditorialHeading
          eyebrow="Collections"
          eyebrowRules
          title="Shop by"
          accent="collection"
          action={
            <Link href="/shop" className="text-link tap">
              Shop everything
            </Link>
          }
        />
      </div>

      <Reveal className="mx-auto mt-10 w-full max-w-[102rem] lg:mt-14">
        <ul className="rail gap-4 px-5 sm:px-8 lg:grid lg:grid-cols-5 lg:overflow-visible lg:px-14 2xl:px-[4.5rem]">
          {categories.map((category) => {
            const from = cheapestIn.get(category.id);
            return (
              <li key={category.id} className="w-[62vw] sm:w-[38vw] lg:w-auto">
                <Link href={`/collections/${category.id}`} className="group block">
                  <ArchFrame
                    src={category.image}
                    alt=""
                    ratio="4 / 5"
                    sizes="(min-width: 1024px) 19vw, (min-width: 640px) 38vw, 62vw"
                    lift
                  />
                  <h3 className="font-display label-whole mt-4 text-center text-[1.25rem]">
                    {category.label}
                  </h3>
                  {from !== undefined && (
                    <p className="mt-1 text-center text-[0.8125rem] text-gold">
                      from {formatPrice(from)}
                    </p>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </Reveal>
    </Section>
  );
}
