import Link from 'next/link';
import { asc, eq, isNull, sql } from 'drizzle-orm';

import { db } from '@/db/client';
import {
  categories,
  inventoryItems,
  inventoryLevels,
  productVariants,
  products,
} from '@/db/schema';
import { getSessionUser } from '@/lib/admin-session';
import { formatPrice } from '@/lib/format';
import { can } from '@/lib/permissions';

export const metadata = { title: 'Products' };

const STATUS_STYLE: Record<string, string> = {
  active: 'bg-sienna-tint text-sienna-dark',
  draft: 'bg-bone text-stone',
  archived: 'bg-ink/10 text-graphite',
};

export default async function AdminProducts() {
  const user = await getSessionUser();
  const mayCreate = can(user, 'product:create');

  const rows = await db
    .select({
      id: products.id,
      handle: products.handle,
      sku: products.sku,
      title: products.title,
      status: products.status,
      featured: products.featured,
      minPricePaise: products.minPricePaise,
      category: categories.label,
      variantCount: sql<number>`(
        SELECT COUNT(*) FROM product_variants v
        WHERE v.product_id = ${products.id} AND v.is_active = 1
      )`,
      onHand: sql<number>`(
        SELECT COALESCE(SUM(l.stocked_quantity - l.reserved_quantity), 0)
        FROM product_variants v
        JOIN inventory_items i ON i.variant_id = v.id
        JOIN inventory_levels l ON l.inventory_item_id = i.id
        WHERE v.product_id = ${products.id}
      )`,
    })
    .from(products)
    .leftJoin(categories, eq(categories.id, products.categoryId))
    .where(isNull(products.deletedAt))
    .orderBy(asc(products.position));

  // Referenced so the imports stay honest about what the subqueries hit.
  void inventoryItems;
  void inventoryLevels;
  void productVariants;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[2rem]">Products</h1>
          <p className="mt-1 text-[0.8125rem] text-stone">
            {rows.length} pieces. Editing a price or stock level updates the
            shop within a few seconds.
          </p>
        </div>
        {/* Hidden from staff, and refused for them in the action too -
         * this is the presentation half of that decision. */}
        {mayCreate && (
          <Link href="/admin/products/new" className="btn btn-solid">
            Add a piece
          </Link>
        )}
      </div>

      <div className="mt-8 overflow-x-auto no-scrollbar">
        <table className="w-full min-w-[46rem] border-collapse text-left text-[0.875rem]">
          <thead>
            <tr className="border-y border-line">
              <th scope="col" className="eyebrow py-3 pr-4 text-stone">Piece</th>
              <th scope="col" className="eyebrow py-3 pr-4 text-stone">Category</th>
              <th scope="col" className="eyebrow py-3 pr-4 text-stone">Price</th>
              <th scope="col" className="eyebrow py-3 pr-4 text-stone">Sizes</th>
              <th scope="col" className="eyebrow py-3 pr-4 text-stone">In stock</th>
              <th scope="col" className="eyebrow py-3 text-stone">Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="border-b border-line/70">
                <td className="py-3 pr-4">
                  <Link
                    href={`/admin/products/${row.handle}`}
                    className="link-sweep"
                  >
                    {row.title}
                  </Link>
                  <span className="mt-0.5 block text-[0.75rem] text-stone">
                    {row.sku}
                    {row.featured && ' · featured'}
                  </span>
                </td>
                <td className="py-3 pr-4 text-graphite">{row.category ?? '—'}</td>
                <td className="py-3 pr-4 text-graphite">
                  {formatPrice(row.minPricePaise)}
                </td>
                <td className="py-3 pr-4 text-graphite">{row.variantCount}</td>
                <td
                  className={`py-3 pr-4 ${
                    Number(row.onHand) <= 0 ? 'text-maroon' : 'text-graphite'
                  }`}
                >
                  {Number(row.onHand)}
                </td>
                <td className="py-3">
                  <span
                    className={`eyebrow px-2 py-1 text-[0.625rem] ${
                      STATUS_STYLE[row.status] ?? ''
                    }`}
                  >
                    {row.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
