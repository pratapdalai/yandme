import { ProductCard } from '@/components/shop/ProductCard';
import { Reveal } from '@/components/ui/Reveal';
import type { ProductView } from '@/db/queries/catalogue';

export function RelatedProducts({ products }: { products: ProductView[] }) {
  if (!products.length) return null;

  return (
    <section className="mt-16 border-t border-line/70 pt-16 lg:mt-20">
      <h2 className="font-display display-sm">You may also like</h2>
      <Reveal className="mt-10">
        <div className="grid grid-cols-2 gap-x-4 gap-y-12 md:grid-cols-4 lg:gap-x-6">
          {products.map((product) => (
            <ProductCard
              key={product.slug}
              product={product}
              sizes="(min-width: 768px) 24vw, 50vw"
            />
          ))}
        </div>
      </Reveal>
    </section>
  );
}
