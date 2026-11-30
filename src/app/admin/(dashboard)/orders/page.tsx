import Link from 'next/link';
import { desc, eq, sql } from 'drizzle-orm';

import { db } from '@/db/client';
import { orderLineItems, orders } from '@/db/schema';
import { formatPrice } from '@/lib/format';

export const metadata = { title: 'Orders' };

const IST = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Kolkata',
});

const PAYMENT_STYLE: Record<string, string> = {
  pending: 'bg-bone text-graphite',
  authorized: 'bg-sienna-tint text-sienna-dark',
  paid: 'bg-sienna-tint text-sienna-dark',
  partially_paid: 'bg-bone text-graphite',
  refunded: 'bg-ink/10 text-graphite',
  partially_refunded: 'bg-ink/10 text-graphite',
  voided: 'bg-ink/10 text-stone',
  expired: 'bg-ink/10 text-stone',
};

const DELIVERY_STYLE: Record<string, string> = {
  unfulfilled: 'bg-bone text-graphite',
  partial: 'bg-bone text-graphite',
  fulfilled: 'bg-sienna-tint text-sienna-dark',
  on_hold: 'bg-ink/10 text-graphite',
  restocked: 'bg-ink/10 text-stone',
};

export default async function AdminOrders({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status } = await searchParams;

  const rows = await db
    .select({
      id: orders.id,
      orderNumber: orders.orderNumber,
      placedAt: orders.placedAt,
      phone: orders.phone,
      email: orders.email,
      channel: orders.channel,
      status: orders.status,
      financialStatus: orders.financialStatus,
      fulfillmentStatus: orders.fulfillmentStatus,
      totalPaise: orders.totalPaise,
      shippingAddress: orders.shippingAddress,
      itemCount: sql<number>`(
        SELECT COALESCE(SUM(li.quantity), 0)
        FROM order_line_items li WHERE li.order_id = ${orders.id}
      )`,
    })
    .from(orders)
    .where(
      status === 'open'
        ? eq(orders.status, 'open')
        : status === 'cancelled'
          ? eq(orders.status, 'cancelled')
          : undefined,
    )
    .orderBy(desc(orders.placedAt))
    .limit(200);

  void orderLineItems;

  const filters = [
    { id: '', label: 'All' },
    { id: 'open', label: 'Open' },
    { id: 'cancelled', label: 'Cancelled' },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[2rem]">Orders</h1>
          <p className="mt-1 text-[0.8125rem] text-stone">
            {rows.length} {rows.length === 1 ? 'order' : 'orders'}. Times are
            IST.
          </p>
        </div>

        <ul className="flex items-center gap-4">
          {filters.map((filter) => (
            <li key={filter.id}>
              <Link
                href={filter.id ? `/admin/orders?status=${filter.id}` : '/admin/orders'}
                className={`eyebrow link-sweep ${
                  (status ?? '') === filter.id ? 'text-ink' : 'text-stone'
                }`}
              >
                {filter.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>

      {rows.length === 0 ? (
        <p className="mt-8 border border-line/70 bg-porcelain p-10 text-center text-[0.875rem] text-stone">
          No orders yet.
        </p>
      ) : (
        <div className="mt-8 overflow-x-auto no-scrollbar">
          <table className="w-full min-w-[52rem] border-collapse text-left text-[0.875rem]">
            <thead>
              <tr className="border-y border-line">
                <th scope="col" className="eyebrow py-3 pr-4 text-stone">Order</th>
                <th scope="col" className="eyebrow py-3 pr-4 text-stone">Placed</th>
                <th scope="col" className="eyebrow py-3 pr-4 text-stone">Customer</th>
                <th scope="col" className="eyebrow py-3 pr-4 text-stone">Items</th>
                <th scope="col" className="eyebrow py-3 pr-4 text-stone">Total</th>
                <th scope="col" className="eyebrow py-3 pr-4 text-stone">Payment</th>
                <th scope="col" className="eyebrow py-3 text-stone">Delivery</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const address = row.shippingAddress as Record<
                  string,
                  string
                > | null;
                return (
                  <tr key={row.id} className="border-b border-line/70">
                    <td className="py-3 pr-4">
                      <Link
                        href={`/admin/orders/${row.orderNumber}`}
                        className="link-sweep"
                      >
                        {row.orderNumber}
                      </Link>
                      {row.status === 'cancelled' && (
                        <span className="mt-0.5 block text-[0.6875rem] text-[#b4432c]">
                          cancelled
                        </span>
                      )}
                    </td>
                    <td className="py-3 pr-4 text-[0.8125rem] text-stone">
                      {IST.format(row.placedAt)}
                    </td>
                    <td className="py-3 pr-4">
                      <span className="block text-graphite">
                        {address?.fullName ?? '—'}
                      </span>
                      <span className="block text-[0.75rem] text-stone">
                        {row.phone}
                        {address?.city ? ` · ${address.city}` : ''}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-graphite">{row.itemCount}</td>
                    <td className="py-3 pr-4 text-graphite">
                      {formatPrice(row.totalPaise)}
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`eyebrow px-2 py-1 text-[0.5625rem] ${
                          PAYMENT_STYLE[row.financialStatus] ?? ''
                        }`}
                      >
                        {row.financialStatus.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="py-3">
                      <span
                        className={`eyebrow px-2 py-1 text-[0.5625rem] ${
                          DELIVERY_STYLE[row.fulfillmentStatus] ?? ''
                        }`}
                      >
                        {row.fulfillmentStatus.replace(/_/g, ' ')}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
