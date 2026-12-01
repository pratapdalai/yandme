import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cookies } from 'next/headers';
import { asc, eq } from 'drizzle-orm';

import { WhatsAppIcon } from '@/components/ui/Icons';
import { PageHeader } from '@/components/ui/PageHeader';
import { site } from '@/config/site';
import { db } from '@/db/client';
import { orderEvents, orderLineItems, orders, taxLines } from '@/db/schema';
import { formatPrice } from '@/lib/format';
import { RECENT_ORDERS_COOKIE } from '@/lib/order-cookies';
import { whatsappLink } from '@/lib/whatsapp';
import { OrderLookup } from './OrderLookup';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Your order',
  robots: { index: false, follow: false },
};

const IST = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
  timeZone: 'Asia/Kolkata',
});

const PAYMENT_COPY: Record<string, string> = {
  pending: 'Awaiting payment',
  authorized: 'Authorised',
  paid: 'Paid',
  partially_paid: 'Part paid',
  partially_refunded: 'Part refunded',
  refunded: 'Refunded',
  voided: 'Voided',
  expired: 'Expired',
};

const DELIVERY_COPY: Record<string, string> = {
  unfulfilled: 'Not dispatched yet',
  partial: 'Partly dispatched',
  fulfilled: 'Dispatched',
  on_hold: 'On hold',
  restocked: 'Restocked',
};

export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ number: string }>;
  searchParams: Promise<{ phone?: string }>;
}) {
  const { number } = await params;
  const { phone } = await searchParams;

  const rows = await db
    .select()
    .from(orders)
    .where(eq(orders.orderNumber, number))
    .limit(1);
  const order = rows[0];
  if (!order) notFound();

  /* An order number alone is not proof of anything - they are
   * sequential, so the next one along is easy to guess. You may see an
   * order if you placed it in this browser, or if you can give the
   * mobile number on it. */
  const store = await cookies();
  const recent = (store.get(RECENT_ORDERS_COOKIE)?.value ?? '').split(',');
  const placedHere = recent.includes(number);

  const digitsGiven = (phone ?? '').replace(/\D/g, '').slice(-10);
  const digitsOnOrder = (order.phone ?? '').replace(/\D/g, '').slice(-10);
  const phoneMatches =
    digitsGiven.length === 10 && digitsGiven === digitsOnOrder;

  if (!placedHere && !phoneMatches) {
    return <OrderLookup orderNumber={number} wrong={Boolean(phone)} />;
  }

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
    taxByTitle.set(
      tax.title,
      (taxByTitle.get(tax.title) ?? 0) + tax.amountPaise,
    );
  }

  const whatsapp = whatsappLink(
    `Hi ${site.name}! About my order ${order.orderNumber} — `,
  );

  return (
    <>
      <PageHeader
        eyebrow={`Order ${order.orderNumber}`}
        title={placedHere ? 'Thank you' : 'Your order'}
        lede={
          placedHere
            ? 'Your sizes are held for you. We will message you on WhatsApp to confirm and arrange payment.'
            : undefined
        }
        compact
      />

      <div className="shell pb-16">
        <div className="grid gap-12 lg:grid-cols-[1fr_20rem] lg:gap-16">
          <div>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-4 border-y border-line/60 py-5 text-[0.8125rem] sm:grid-cols-4">
              <div>
                <dt className="eyebrow text-stone">Placed</dt>
                <dd className="mt-1 text-graphite">
                  {IST.format(order.placedAt)}
                </dd>
              </div>
              <div>
                <dt className="eyebrow text-stone">Payment</dt>
                <dd className="mt-1 text-graphite">
                  {PAYMENT_COPY[order.financialStatus] ?? order.financialStatus}
                </dd>
              </div>
              <div>
                <dt className="eyebrow text-stone">Delivery</dt>
                <dd className="mt-1 text-graphite">
                  {DELIVERY_COPY[order.fulfillmentStatus] ??
                    order.fulfillmentStatus}
                </dd>
              </div>
              <div>
                <dt className="eyebrow text-stone">Total</dt>
                <dd className="mt-1 text-graphite">
                  {formatPrice(order.totalPaise)}
                </dd>
              </div>
            </dl>

            <ul className="mt-8 divide-y divide-line/60 border-y border-line/60">
              {lines.map((line) => (
                <li key={line.id} className="flex justify-between gap-6 py-4">
                  <div className="min-w-0">
                    <p className="text-[0.9375rem]">{line.nameSnapshot}</p>
                    <p className="mt-0.5 text-[0.8125rem] text-stone">
                      Size {line.sizeSnapshot} &middot; qty {line.quantity}{' '}
                      &middot; {line.skuSnapshot}
                    </p>
                  </div>
                  <p className="shrink-0 text-[0.9375rem]">
                    {formatPrice(line.lineTotalPaise)}
                  </p>
                </li>
              ))}
            </ul>

            {events.length > 0 && (
              <section className="mt-10">
                <h2 className="eyebrow text-stone">History</h2>
                <ol className="mt-4 space-y-3 text-[0.8125rem]">
                  {events.map((event) => (
                    <li key={event.id} className="flex gap-4">
                      <span className="shrink-0 text-stone">
                        {IST.format(event.createdAt)}
                      </span>
                      <span className="text-graphite">
                        {event.message ?? event.type}
                      </span>
                    </li>
                  ))}
                </ol>
              </section>
            )}
          </div>

          <aside>
            <h2 className="eyebrow text-stone">Summary</h2>
            <dl className="mt-5 space-y-2.5 border-t border-line/60 pt-5 text-[0.875rem]">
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
              <div className="flex justify-between border-t border-line/60 pt-3 text-[1rem]">
                <dt>Total</dt>
                <dd>{formatPrice(order.totalPaise)}</dd>
              </div>
            </dl>

            {taxByTitle.size > 0 && (
              <dl className="mt-3 space-y-1 text-[0.8125rem] text-stone">
                <div className="flex justify-between">
                  <dt>Includes GST</dt>
                  <dd>{formatPrice(order.taxTotalPaise)}</dd>
                </div>
                {[...taxByTitle].map(([title, amount]) => (
                  <div key={title} className="flex justify-between pl-3">
                    <dt>{title}</dt>
                    <dd>{formatPrice(amount)}</dd>
                  </div>
                ))}
              </dl>
            )}

            {address && (
              <div className="mt-8 border-t border-line/60 pt-5">
                <h2 className="eyebrow text-stone">Delivering to</h2>
                <address className="mt-3 text-[0.8125rem] not-italic leading-relaxed text-graphite">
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
                  <br />
                  {address.phone}
                </address>
              </div>
            )}

            <a
              href={whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-whatsapp mt-8 w-full"
            >
              <WhatsAppIcon className="h-4 w-4" />
              Ask about this order
            </a>
            <Link href="/shop" className="btn btn-outline mt-3 w-full">
              Keep shopping
            </Link>
          </aside>
        </div>
      </div>
    </>
  );
}
