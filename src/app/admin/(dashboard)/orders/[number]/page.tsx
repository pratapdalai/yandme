import Link from 'next/link';
import { notFound } from 'next/navigation';
import { asc, eq } from 'drizzle-orm';

import { db } from '@/db/client';
import { orderEvents, orderLineItems, orders, taxLines } from '@/db/schema';
import { getSessionUser } from '@/lib/admin-session';
import { can } from '@/lib/permissions';
import { formatPrice } from '@/lib/format';
import { whatsappLink } from '@/lib/whatsapp';
import { site } from '@/config/site';
import { OrderControls } from './OrderControls';

export const metadata = { title: 'Order' };

const IST = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Kolkata',
});

export default async function AdminOrderPage({
  params,
}: {
  params: Promise<{ number: string }>;
}) {
  const { number } = await params;
  const user = await getSessionUser();

  const rows = await db
    .select()
    .from(orders)
    .where(eq(orders.orderNumber, number))
    .limit(1);
  const order = rows[0];
  if (!order) notFound();

  const [lines, taxes, events] = await Promise.all([
    db.select().from(orderLineItems).where(eq(orderLineItems.orderId, order.id)),
    db.select().from(taxLines).where(eq(taxLines.orderId, order.id)),
    db
      .select()
      .from(orderEvents)
      .where(eq(orderEvents.orderId, order.id))
      .orderBy(asc(orderEvents.createdAt)),
  ]);

  const address = order.shippingAddress as Record<string, string> | null;

  const taxByTitle = new Map<string, number>();
  for (const tax of taxes) {
    taxByTitle.set(tax.title, (taxByTitle.get(tax.title) ?? 0) + tax.amountPaise);
  }

  const whatsapp = whatsappLink(
    `Hi ${address?.fullName ?? 'there'}, this is ${site.name} about your order ${order.orderNumber}. `,
  );

  return (
    <div>
      <nav aria-label="Breadcrumb" className="mb-6">
        <Link href="/admin/orders" className="eyebrow link-sweep text-stone">
          &larr; All orders
        </Link>
      </nav>

      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h1 className="font-display text-[2rem]">{order.orderNumber}</h1>
        <p className="text-[0.8125rem] text-stone">
          Placed {IST.format(order.placedAt)} &middot; {order.channel}
        </p>
      </div>

      {order.status === 'cancelled' && (
        <p className="mt-4 border border-[#b4432c]/30 bg-[#b4432c]/5 px-4 py-3 text-[0.8125rem] text-[#b4432c]">
          Cancelled{order.cancelReason ? `: ${order.cancelReason}` : ''}. The
          reserved stock has been released.
        </p>
      )}

      <div className="mt-8 grid gap-12 lg:grid-cols-[1fr_20rem] lg:gap-14">
        <div>
          <h2 className="eyebrow text-stone">Items</h2>
          <ul className="mt-4 divide-y divide-line/60 border-y border-line/60">
            {lines.map((line) => (
              <li key={line.id} className="flex justify-between gap-6 py-4">
                <div className="min-w-0">
                  <p className="text-[0.9375rem]">{line.nameSnapshot}</p>
                  <p className="mt-0.5 text-[0.75rem] text-stone">
                    Size {line.sizeSnapshot} &middot; qty {line.quantity}{' '}
                    &middot; {line.skuSnapshot}
                    {line.hsnCodeSnapshot ? ` · HSN ${line.hsnCodeSnapshot}` : ''}
                  </p>
                  <p className="mt-0.5 text-[0.75rem] text-stone">
                    {formatPrice(line.unitPricePaise)} each &middot; dispatched{' '}
                    {line.fulfilledQuantity}/{line.quantity}
                  </p>
                </div>
                <p className="shrink-0 text-[0.9375rem]">
                  {formatPrice(line.lineTotalPaise)}
                </p>
              </li>
            ))}
          </ul>

          <section className="mt-10">
            <h2 className="eyebrow text-stone">History</h2>
            <ol className="mt-4 space-y-3 text-[0.8125rem]">
              {events.map((event) => (
                <li key={event.id} className="flex flex-wrap gap-x-4 gap-y-1">
                  <span className="shrink-0 text-stone">
                    {IST.format(event.createdAt)}
                  </span>
                  <span className="text-graphite">
                    {event.message ??
                      (event.fromValue
                        ? `${event.type.replace(/_/g, ' ')}: ${event.fromValue} → ${event.toValue}`
                        : event.type.replace(/_/g, ' '))}
                  </span>
                  <span className="text-stone">&mdash; {event.actor}</span>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside className="space-y-8">
          <div>
            <h2 className="eyebrow text-stone">Totals</h2>
            <dl className="mt-4 space-y-2 border-t border-line/60 pt-4 text-[0.875rem]">
              <div className="flex justify-between">
                <dt className="text-graphite">Subtotal</dt>
                <dd>{formatPrice(order.subtotalPaise)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-graphite">Shipping</dt>
                <dd>
                  {order.shippingTotalPaise === 0
                    ? 'Free'
                    : formatPrice(order.shippingTotalPaise)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-line/60 pt-2 text-[1rem]">
                <dt>Total</dt>
                <dd>{formatPrice(order.totalPaise)}</dd>
              </div>
              <div className="flex justify-between pt-1 text-[0.75rem] text-stone">
                <dt>Includes GST</dt>
                <dd>{formatPrice(order.taxTotalPaise)}</dd>
              </div>
              {[...taxByTitle].map(([title, amount]) => (
                <div
                  key={title}
                  className="flex justify-between pl-3 text-[0.75rem] text-stone"
                >
                  <dt>{title}</dt>
                  <dd>{formatPrice(amount)}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div>
            <h2 className="eyebrow text-stone">Customer</h2>
            {address && (
              <address className="mt-4 text-[0.8125rem] not-italic leading-relaxed text-graphite">
                {address.fullName}
                <br />
                {address.line1}
                {address.line2 ? (
                  <>
                    <br />
                    {address.line2}
                  </>
                ) : null}
                <br />
                {address.city}, {address.state} {address.pincode}
              </address>
            )}
            <p className="mt-3 text-[0.8125rem]">
              <a href={`tel:${order.phone}`} className="link-sweep text-graphite">
                {order.phone}
              </a>
              {order.email && (
                <>
                  <br />
                  <a
                    href={`mailto:${order.email}`}
                    className="link-sweep text-graphite"
                  >
                    {order.email}
                  </a>
                </>
              )}
            </p>
            <a
              href={whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-whatsapp mt-4 w-full"
            >
              Message on WhatsApp
            </a>
          </div>

          {order.customerNote && (
            <div>
              <h2 className="eyebrow text-stone">Their note</h2>
              <p className="mt-3 whitespace-pre-wrap text-[0.8125rem] leading-relaxed text-graphite">
                {order.customerNote}
              </p>
            </div>
          )}

          <OrderControls
            mayCancel={can(user, 'order:cancel')}
            orderNumber={order.orderNumber}
            financialStatus={order.financialStatus}
            fulfillmentStatus={order.fulfillmentStatus}
            cancelled={order.status === 'cancelled'}
          />
        </aside>
      </div>
    </div>
  );
}
