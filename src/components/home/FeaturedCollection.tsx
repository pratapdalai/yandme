import { ProductCard } from '@/components/shop/ProductCard';
import { EditorialHeading } from '@/components/ui/EditorialHeading';
import { Reveal } from '@/components/ui/Reveal';
import { Section } from '@/components/ui/Section';
import { CarouselControls } from '@/components/ui/CarouselControls';
import { getFeaturedProducts } from '@/db/queries/catalogue';

/* ==================================================================
 *  The wanted list
 *  ------------------------------------------------------------------
 *  A scroll-snapping row of featured pieces on an emerald band.
 *
 *  The rail is a plain overflow-x container, so it scrolls with a
 *  finger, a trackpad, a scrollbar and the keyboard before any
 *  JavaScript loads. The arrows are an enhancement on top of that,
 *  not the mechanism.
 * ================================================================== */

const RAIL_ID = 'wanted-list-rail';

export async function FeaturedCollection() {
  const selection = await getFeaturedProducts(8);
  if (!selection.length) return null;

  return (
    <Section tone="dark" className="py-14 lg:py-20">
      <div className="shell">
        <EditorialHeading
          eyebrow="The edit"
          title="The wanted"
          accent="list"
          action={<CarouselControls railId={RAIL_ID} total={selection.length} />}
        />
      </div>

      <Reveal className="mx-auto mt-10 w-full max-w-[102rem] lg:mt-14">
        <ul
          id={RAIL_ID}
          className="rail gap-4 px-5 pb-2 sm:px-8 lg:gap-6 lg:px-14 2xl:px-[4.5rem]"
        >
          {selection.map((product) => (
            <li
              key={product.slug}
              className="w-[62vw] sm:w-[38vw] lg:w-[23%] xl:w-[22%]"
            >
              <ProductCard
                product={product}
                sizes="(min-width: 1024px) 23vw, (min-width: 640px) 38vw, 62vw"
              />
            </li>
          ))}
        </ul>
      </Reveal>
    </Section>
  );
}
