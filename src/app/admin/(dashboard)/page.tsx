import Link from 'next/link';
import { and, count, eq, isNull, lte, sql } from 'drizzle-orm';

import { db } from '@/db/client';
import {
  enquiries,
  orders,
  inventoryItems,
  inventoryLevels,
  newsletterSubscribers,
  productVariants,
  products,
} from '@/db/schema';
import { formatPrice } from '@/lib/format';
import { runMaintenanceQuietly } from '@/lib/maintenance';
import { getSessionUser } from '@/lib/admin-session';
import { can } from '@/lib/permissions';

export const metadata = { title: 'Overview' };

/** Pieces at or below this many in stock want attention. */
const LOW_STOCK = 2;

export default async function AdminOverview() {
  // So the stock figures on this page are not quietly wrong.
  await runMaintenanceQuietly();

  const user = await getSessionUser();
  const maySeeValuation = can(user, 'product:price');

  const [
    activeProducts,
    draftProducts,
    newEnquiries,
    subscribers,
    lowStock,
    stockValue,
    openOrders,
    unpaidOrders,
  ] = await Promise.all([
    db
      .select({ n: count() })
      .from(products)
      .where(and(eq(products.status, 'active'), isNull(products.deletedAt))),
    db
      .select({ n: count() })
      .from(products)
      .where(and(eq(products.status, 'draft'), isNull(products.deletedAt))),
    db.select({ n: count() }).from(enquiries).where(eq(enquiries.status, 'new')),
    db
      .select({ n: count() })
      .from(newsletterSubscribers)
      .where(eq(newsletterSubscribers.status, 'subscribed')),

    /* Sizes running out, worth seeing on the way in. */
    db
      .select({
        handle: products.handle,
        title: products.title,
        size: productVariants.title,
        onHand: sql<number>`${inventoryLevels.stockedQuantity} - ${inventoryLevels.reservedQuantity}`,
      })
      .from(inventoryLevels)
      .innerJoin(
        inventoryItems,
        eq(inventoryItems.id, inventoryLevels.inventoryItemId),
      )
      .innerJoin(
        productVariants,
        eq(productVariants.id, inventoryItems.variantId),
      )
      .innerJoin(products, eq(products.id, productVariants.productId))
      .where(
        and(
          isNull(products.deletedAt),
          eq(productVariants.isActive, true),
          eq(productVariants.inventoryPolicy, 'deny'),
          lte(
            sql`${inventoryLevels.stockedQuantity} - ${inventoryLevels.reservedQuantity}`,
            LOW_STOCK,
          ),
        ),
      )
      .limit(25),

    db
      .select({
        total: sql<number>`COALESCE(SUM(${inventoryLevels.stockedQuantity} * ${productVariants.pricePaise}), 0)`,
      })
      .from(inventoryLevels)
      .innerJoin(
        inventoryItems,
        eq(inventoryItems.id, inventoryLevels.inventoryItemId),
      )
      .innerJoin(
        productVariants,
        eq(productVariants.id, inventoryItems.variantId),
      ),

    db.select({ n: count() }).from(orders).where(eq(orders.status, 'open')),
    db
      .select({ n: count() })
      .from(orders)
      .where(eq(orders.financialStatus, 'pending')),
  ]);

  const tiles = [
    { label: 'Open orders', value: openOrders[0]?.n ?? 0, href: '/admin/orders?status=open' },
    { label: 'Awaiting payment', value: unpaidOrders[0]?.n ?? 0, href: '/admin/orders' },
    { label: 'Active products', value: activeProducts[0]?.n ?? 0, href: '/admin/products' },
    { label: 'Drafts', value: draftProducts[0]?.n ?? 0, href: '/admin/products' },
    { label: 'New enquiries', value: newEnquiries[0]?.n ?? 0, href: '/admin/enquiries' },
    { label: 'Subscribers', value: subscribers[0]?.n ?? 0, href: '/admin/enquiries' },
  ];

  return (
    <div>
      <h1 className="font-display text-[2rem]">Overview</h1>
      {user && (
        <p className="mt-1 text-[0.8125rem] text-stone">
          Signed in as {user.name}.{' '}
          {maySeeValuation
            ? 'You have full access.'
            : 'You can manage orders, stock, photographs and enquiries.'}
        </p>
      )}

      <div className="mt-8 grid gap-px overflow-hidden border border-line/70 bg-line/70 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {tiles.map((tile) => (
          <Link
            key={tile.label}
            href={tile.href}
            className="group bg-porcelain p-6 transition-colors duration-300 hover:bg-bone/50"
          >
            <p className="eyebrow text-stone">{tile.label}</p>
            <p className="font-display mt-3 text-[2.25rem] leading-none">
              {tile.value}
            </p>
          </Link>
        ))}
      </div>

      {maySeeValuation && (
        <p className="mt-4 text-[0.8125rem] text-stone">
          Stock on hand is worth{' '}
          <strong className="font-normal text-graphite">
            {formatPrice(Number(stockValue[0]?.total ?? 0))}
          </strong>{' '}
          at retail prices.
        </p>
      )}

      <section className="mt-12">
        <h2 className="font-display text-[1.5rem]">
          Running low{' '}
          <span className="text-[0.875rem] text-stone">
            ({LOW_STOCK} or fewer)
          </span>
        </h2>

        {lowStock.length === 0 ? (
          <p className="mt-4 text-[0.875rem] text-stone">
            Nothing is running low. Every size has more than {LOW_STOCK} left.
          </p>
        ) : (
          <div className="mt-5 overflow-x-auto no-scrollbar">
            <table className="w-full min-w-[32rem] border-collapse text-left text-[0.875rem]">
              <thead>
                <tr className="border-y border-line">
                  <th scope="col" className="eyebrow py-3 pr-4 text-stone">Piece</th>
                  <th scope="col" className="eyebrow py-3 pr-4 text-stone">Size</th>
                  <th scope="col" className="eyebrow py-3 text-stone">Left</th>
                </tr>
              </thead>
              <tbody>
                {lowStock.map((row) => (
                  <tr
                    key={`${row.handle}-${row.size}`}
                    className="border-b border-line/70"
                  >
                    <td className="py-3 pr-4">
                      <Link
                        href={`/admin/products/${row.handle}`}
                        className="link-sweep"
                      >
                        {row.title}
                      </Link>
                    </td>
                    <td className="py-3 pr-4 text-graphite">{row.size}</td>
                    <td
                      className={`py-3 ${
                        Number(row.onHand) <= 0 ? 'text-[#b4432c]' : 'text-graphite'
                      }`}
                    >
                      {Number(row.onHand) <= 0 ? 'Sold out' : row.onHand}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
