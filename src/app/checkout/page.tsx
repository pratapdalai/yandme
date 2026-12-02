import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { PageHeader } from '@/components/ui/PageHeader';
import { PlusMinusIcon } from '@/components/ui/Icons';
import { getCart, type CartLine, type CartTotals } from '@/lib/cart';
import { formatPrice } from '@/lib/format';
import { CheckoutForm } from './CheckoutForm';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Checkout',
  robots: { index: false, follow: false },
};

/** The lines and the totals, used by the phone's disclosure and by
 *  the desktop panel. Written once so the two cannot drift. */
function OrderSummary({
  lines,
  totals,
}: {
  lines: CartLine[];
  totals: CartTotals;
}) {
  return (
    <>
      <ul className="space-y-3 border-t border-line/60 pt-5 text-[0.8125rem]">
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
          <dd>
            {totals.shippingPaise === 0
              ? 'Free'
              : formatPrice(totals.shippingPaise)}
          </dd>
        </div>
        <div className="flex justify-between border-t border-line/60 pt-3 text-[1rem]">
          <dt>Total</dt>
          <dd>{formatPrice(totals.totalPaise)}</dd>
        </div>
        <p className="pt-1 text-[0.8125rem] text-stone">
          Includes GST of {formatPrice(totals.taxTotalPaise)}. The exact split
          is set from your delivery state.
        </p>
      </dl>
    </>
  );
}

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

      {/* pt-10 / lg:pt-14, the same as the bag.
 
          There was no top padding at all, so the first field sat
          against the bottom of the green header and the summary's
          "YOUR BAG" label was clipped by it. */}
      <div className="shell pb-28 pt-10 lg:pb-20 lg:pt-14">
        {/* Phones: the summary collapses to one row at the top.
 
            A checkout on a 390px screen is five or six screens of
            fields, and the order sat under all of them - so the one
            thing worth checking before typing an address was the one
            thing you had to finish typing to reach. <details> rather
            than state: it is a disclosure, it works before hydration,
            and the browser already knows how to do it. */}
        <details className="group mb-8 border border-line/70 lg:hidden">
          <summary className="flex min-h-12 cursor-pointer items-center justify-between gap-4 px-4 text-[0.875rem] [&::-webkit-details-marker]:hidden">
            <span className="group-open:hidden">
              Show order summary
            </span>
            <span className="hidden group-open:inline">
              Hide order summary
            </span>
            <span className="flex items-center gap-3">
              <span className="text-[0.9375rem]">
                {formatPrice(totals.totalPaise)}
              </span>
              <PlusMinusIcon className="h-3.5 w-3.5 shrink-0 text-sienna" />
            </span>
          </summary>
          <div className="border-t border-line/70 px-4 pb-5 pt-4">
            <OrderSummary lines={lines} totals={totals} />
          </div>
        </details>

        <div className="grid gap-12 lg:grid-cols-[1fr_22rem] lg:gap-16">
          <div className="max-w-xl">
            <CheckoutForm totalPaise={totals.totalPaise} />
          </div>

          {/* The same panel the bag uses: a bordered bone box, sticky
              beside the form. It was a bare column of text, so the two
              pages showed the same figures in two different shapes. */}
          <aside className="hidden lg:sticky lg:top-[calc(var(--header-h)+1.5rem)] lg:block lg:self-start">
            <div className="border-[0.5px] border-line bg-bone p-6">
              <h2 className="eyebrow text-stone">Your bag</h2>
              <div className="mt-5">
                <OrderSummary lines={lines} totals={totals} />
              </div>

              <Link
                href="/cart"
                className="eyebrow link-quiet mt-6 inline-block text-stone"
              >
                Edit bag
              </Link>
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}
