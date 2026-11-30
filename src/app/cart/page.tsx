import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';

import { PageHeader } from '@/components/ui/PageHeader';
import { TrustStrip } from '@/components/ui/TrustStrip';
import { getCart } from '@/lib/cart';
import { formatPrice } from '@/lib/format';
import { removeCartItem, updateCartItem } from './actions';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Your bag',
  robots: { index: false, follow: true },
};

export default async function CartPage() {
  const cart = await getCart();
  const { lines, totals, adjustments } = cart;

  return (
    <>
      <PageHeader
        eyebrow="Your bag"
        title={
          totals.itemCount === 0
            ? 'Your bag is empty'
            : `${totals.itemCount} ${totals.itemCount === 1 ? 'piece' : 'pieces'}`
        }
        crumbs={[{ name: 'Bag', path: '/cart' }]}
        compact
      />

      <div className="shell pb-20">
        {adjustments.length > 0 && (
          <ul
            role="status"
            className="mb-8 space-y-1 border border-sienna/40 bg-sienna-tint/50 px-5 py-4 text-[0.8125rem] text-sienna-dark"
          >
            {adjustments.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        )}

        {lines.length === 0 ? (
          <div className="border border-line/70 px-6 py-14 text-center">
            <p className="font-display text-[1.5rem]">Nothing in here yet</p>
            <p className="mx-auto mt-3 max-w-sm text-[0.875rem] leading-relaxed text-stone">
              Everything we currently have is one tap away.
            </p>
            <Link href="/shop" className="btn btn-solid mt-8">
              Shop the collection
            </Link>
          </div>
        ) : (
          <div className="grid gap-12 lg:grid-cols-[1fr_22rem] lg:gap-16">
            {/* Lines */}
            <ul className="divide-y divide-line/60 border-y border-line/60">
              {lines.map((line) => (
                <li key={line.id} className="flex gap-4 py-5 sm:gap-6">
                  <Link
                    href={`/product/${line.slug}`}
                    className="media relative aspect-[3/4] w-20 shrink-0 sm:w-24"
                  >
                    {line.image && (
                      <Image
                        src={line.image}
                        alt={line.name}
                        fill
                        sizes="96px"
                        className="object-cover"
                      />
                    )}
                  </Link>

                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                      <div className="min-w-0">
                        <Link
                          href={`/product/${line.slug}`}
                          className="link-sweep text-[0.9375rem]"
                        >
                          {line.name}
                        </Link>
                        <p className="mt-0.5 text-[0.75rem] text-stone">
                          Size {line.size}
                          {line.colour && ` · ${line.colour}`}
                          {line.madeToOrder && ' · made to order'}
                        </p>
                        <p className="mt-0.5 text-[0.6875rem] text-stone">
                          {line.sku}
                        </p>
                      </div>
                      <p className="text-[0.9375rem]">
                        {formatPrice(line.lineTotalPaise)}
                      </p>
                    </div>

                    {line.capturedPricePaise !== line.unitPricePaise && (
                      <p className="mt-1 text-[0.75rem] text-sienna-dark">
                        Price changed since you added this &mdash; now{' '}
                        {formatPrice(line.unitPricePaise)} each.
                      </p>
                    )}

                    <div className="mt-auto flex flex-wrap items-center gap-4 pt-3">
                      <form action={updateCartItem} className="flex items-center gap-2">
                        <input type="hidden" name="itemId" value={line.id} />
                        <label
                          htmlFor={`qty-${line.id}`}
                          className="text-[0.6875rem] uppercase tracking-[0.18em] text-stone"
                        >
                          Qty
                        </label>
                        <select
                          id={`qty-${line.id}`}
                          name="quantity"
                          defaultValue={line.quantity}
                          className="border border-line bg-transparent px-2 py-1 text-[0.8125rem]"
                        >
                          {Array.from({ length: line.maxQuantity }, (_, i) => i + 1).map(
                            (n) => (
                              <option key={n} value={n}>
                                {n}
                              </option>
                            ),
                          )}
                        </select>
                        <button type="submit" className="eyebrow link-quiet text-stone">
                          Update
                        </button>
                      </form>

                      <form action={removeCartItem}>
                        <input type="hidden" name="itemId" value={line.id} />
                        <button type="submit" className="eyebrow link-quiet text-stone">
                          Remove
                        </button>
                      </form>
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            {/* Summary */}
            <aside className="lg:sticky lg:top-[calc(var(--header-h)+1.5rem)] lg:self-start">
              <h2 className="eyebrow text-stone">Summary</h2>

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
              </dl>

              {/* Prices include GST, so this explains rather than adds. */}
              {totals.taxLines.length > 0 && (
                <dl className="mt-3 space-y-1 text-[0.75rem] text-stone">
                  <div className="flex justify-between">
                    <dt>Includes GST</dt>
                    <dd>{formatPrice(totals.taxTotalPaise)}</dd>
                  </div>
                  {totals.taxLines.map((tax) => (
                    <div key={tax.title} className="flex justify-between pl-3">
                      <dt>{tax.title}</dt>
                      <dd>{formatPrice(tax.amountPaise)}</dd>
                    </div>
                  ))}
                  <p className="pt-1 leading-relaxed">
                    Final GST split is confirmed at checkout, once we know the
                    delivery state.
                  </p>
                </dl>
              )}

              {totals.freeShippingShortfallPaise > 0 && (
                <p className="mt-4 border border-line/70 bg-bone/40 px-4 py-3 text-[0.75rem] leading-relaxed text-graphite">
                  Add {formatPrice(totals.freeShippingShortfallPaise)} more for
                  free shipping.
                </p>
              )}

              <Link href="/checkout" className="btn btn-solid mt-6 w-full">
                Checkout
              </Link>
              <Link href="/shop" className="btn btn-outline mt-3 w-full">
                Continue shopping
              </Link>
            </aside>
          </div>
        )}
      </div>

      <TrustStrip />
    </>
  );
}
