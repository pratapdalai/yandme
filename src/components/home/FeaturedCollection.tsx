import { ProductCard } from '@/components/shop/ProductCard';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { Reveal } from '@/components/ui/Reveal';
import { getFeaturedProducts } from '@/db/queries/catalogue';

export async function FeaturedCollection() {
  const selection = await getFeaturedProducts(8);

  return (
    <section className="bg-bone/50 py-14 lg:py-14">
      <div className="shell">
        <SectionHeading
          eyebrow="The edit"
          title="Pieces we are wearing now"
          lede="A short list from the current collection - the ones that keep going out of the studio."
          action={{ label: 'All pieces', href: '/shop' }}
        />

        <div className="mt-12 grid grid-cols-2 gap-x-4 gap-y-12 md:grid-cols-3 lg:mt-16 lg:gap-x-6 xl:grid-cols-4">
          {selection.map((product, index) => (
            <Reveal key={product.slug} delay={(index % 4) * 70}>
              {/* All below the fold - the hero owns the LCP */}
              <ProductCard product={product} />
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
