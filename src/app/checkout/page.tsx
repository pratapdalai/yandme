import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { PageHeader } from '@/components/ui/PageHeader';
import { getCart } from '@/lib/cart';
import { formatPrice } from '@/lib/format';
import { CheckoutForm } from './CheckoutForm';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Checkout',
  robots: { index: false, follow: false },
};

export default async function CheckoutPage() {
  const cart = await getCart();
  if (cart.lines.length === 0) redirect('/cart');

  const { lines, totals } = cart;

  return (
    <>
      <PageHeader
        eyebrow="Checkout"
        title="Where should it go?"
        crumbs={[
          { name: 'Bag', path: '/cart' },
          { name: 'Checkout', path: '/checkout' },
        ]}
        compact
      />

      <div className="shell pb-16">
        <div className="grid gap-12 lg:grid-cols-[1fr_22rem] lg:gap-16">
          <div className="max-w-xl">
            <CheckoutForm />
          </div>

          <aside className="lg:sticky lg:top-[calc(var(--header-h)+1.5rem)] lg:self-start">
            <h2 className="eyebrow text-stone">Your bag</h2>

            <ul className="mt-5 space-y-3 border-t border-line/60 pt-5 text-[0.8125rem]">
              {lines.map((line) => (
                <li key={line.id} className="flex justify-between gap-4">
                  <span className="min-w-0 text-graphite">
                    {line.name}
                    <span className="block text-[0.8125rem] text-stone">
                      Size {line.size} &middot; qty {line.quantity}
                    </span>
                  </span>
                  <span className="shrink-0">{formatPrice(line.lineTotalPaise)}</span>
                </li>
              ))}
            </ul>

            <dl className="mt-5 space-y-2.5 border-t border-line/60 pt-5 text-[0.875rem]">
              <div className="flex justify-between">
                <dt className="text-graphite">Subtotal</dt>
                <dd>{formatPrice(totals.subtotalPaise)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-graphite">Shipping</dt>
                <dd>{totals.shippingPaise === 0 ? 'Free' : formatPrice(totals.shippingPaise)}</dd>
              </div>
              <div className="flex justify-between border-t border-line/60 pt-3 text-[1rem]">
                <dt>Total</dt>
                <dd>{formatPrice(totals.totalPaise)}</dd>
              </div>
              <p className="pt-1 text-[0.8125rem] text-stone">
                Includes GST of {formatPrice(totals.taxTotalPaise)}. The exact
                split is set from your delivery state.
              </p>
            </dl>

            <Link href="/cart" className="eyebrow link-quiet mt-6 inline-block text-stone">
              Edit bag
            </Link>
          </aside>
        </div>
      </div>
    </>
  );
}
