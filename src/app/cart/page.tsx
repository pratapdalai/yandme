import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';

import { ProductCard } from '@/components/shop/ProductCard';
import { ArrowRightIcon } from '@/components/ui/Icons';
import { EditorialHeading } from '@/components/ui/EditorialHeading';
import { PageHeader } from '@/components/ui/PageHeader';
import { Section } from '@/components/ui/Section';
import { getFeaturedProducts } from '@/db/queries/catalogue';
import { getCart } from '@/lib/cart';
import { formatPrice } from '@/lib/format';
import { removeCartItem, updateCartItem } from './actions';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Your bag',
  robots: { index: false, follow: true },
};

/* ==================================================================
 *  Cart
 *  ------------------------------------------------------------------
 *  Ivory throughout. Money and quantities are the one place on the
 *  site where legibility beats atmosphere.
 *
 *  The quantity stepper is two submit buttons in one form rather than
 *  a select and an Update button. It changes the total the moment you
 *  press it, needs no JavaScript, and removes the line when the count
 *  reaches zero - which the server action already handles.
 * ================================================================== */

export default async function CartPage() {
  const cart = await getCart();
  const { lines, totals, adjustments } = cart;
  const suggestions = await getFeaturedProducts(4);

  const threshold =
    totals.subtotalPaise + totals.freeShippingShortfallPaise;
  const progress =
    threshold > 0
      ? Math.min(100, Math.round((totals.subtotalPaise / threshold) * 100))
      : 100;

  return (
      <>
        {/* The same masthead Saved and Checkout use. The bag was the
            one page in the flow without it, so moving between bag,
            saved and checkout changed the shape of the page under
            you. The ivory body below is unchanged - money and
            quantities still belong on paper. */}
        <PageHeader
          title={
            totals.itemCount === 0
              ? 'Your bag is empty'
              : `${totals.itemCount} ${totals.itemCount === 1 ? 'piece' : 'pieces'}`
          }
          crumbs={[{ name: 'Bag', path: '/cart' }]}
          compact
        />

      <Section tone="light" as="div">
        <div className="shell pb-28 pt-10 lg:pb-20 lg:pt-14">

          {adjustments.length > 0 && (
            <ul
              role="status"
              className="mt-8 space-y-1 border border-sienna/40 bg-sienna-tint/60 px-5 py-4 text-[0.8125rem] text-sienna-dark"
            >
              {adjustments.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          )}

          {lines.length === 0 ? (
            /* The heading above already says the bag is empty, so the
               box says what to do about it instead of saying it again.
               It read "Your bag is empty." under a title reading "Your
               bag is empty" - the same sentence twice, forty pixels
               apart. */
            <div className="mt-10 border border-line/70 px-6 py-16 text-center">
              <p className="mx-auto max-w-sm text-[0.9375rem] leading-relaxed text-stone">
                Everything we currently have is one tap away.
              </p>
              <Link href="/shop" className="btn-primary tap mt-8">
                Shop the collection
                <ArrowRightIcon className="btn-arrow h-3.5 w-3.5" />
              </Link>
            </div>
          ) : (
            <div className="mt-10 grid gap-12 lg:grid-cols-[1fr_22rem] lg:gap-16">
              {/* Lines */}
              <div>
              {/* Free shipping progress, at the top where it can still
                  change what someone does next.
 
                  Inside the items column rather than above the grid.
                  It was max-w-xl, which on a wide screen stopped about
                  halfway across the column it was measuring - a
                  progress bar that does not reach the end of its own
                  row reads as stuck. The track is faint, so the filled
                  part is the part you see. */}
              <div className="mb-8" aria-live="polite">
                <p className="text-[0.8125rem] text-graphite">
                  {totals.freeShippingShortfallPaise > 0 ? (
                    <>
                      Add{' '}
                      <strong className="font-normal text-sienna">
                        {formatPrice(totals.freeShippingShortfallPaise)}
                      </strong>{' '}
                      more for free shipping.
                    </>
                  ) : (
                    'You have free shipping.'
                  )}
                </p>
                <div
                  className="mt-2.5 h-[3px] w-full bg-line/50"
                  role="progressbar"
                  aria-valuenow={progress}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Progress towards free shipping"
                >
                  <div
                    className="h-full bg-sienna transition-[width] duration-500 ease-[var(--ease-luxe)]"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>

              <ul className="divide-y divide-line/60 border-y border-line/60">
                {lines.map((line) => (
                  <li key={line.id} className="flex gap-4 py-5 sm:gap-6">
                    <Link
                      href={`/product/${line.slug}`}
                      className="relative aspect-[3/4] w-20 shrink-0 overflow-hidden border-[0.5px] border-line bg-bone sm:w-24"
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
                            className="font-display link-sweep text-[1.0625rem]"
                          >
                            {line.name}
                          </Link>
                          <p className="mt-1 text-[0.8125rem] text-stone">
                            Size {line.size}
                            {line.colour && ` · ${line.colour}`}
                            {line.madeToOrder && ' · made to order'}
                          </p>
                          <p className="mt-0.5 text-[0.8125rem] uppercase tracking-[0.14em] text-stone">
                            {line.sku}
                          </p>
                        </div>
                        <p className="text-[0.9375rem] text-sienna">
                          {formatPrice(line.lineTotalPaise)}
                        </p>
                      </div>

                      {line.capturedPricePaise !== line.unitPricePaise && (
                        <p className="mt-1 text-[0.8125rem] text-sienna-dark">
                          Price changed since you added this &mdash; now{' '}
                          {formatPrice(line.unitPricePaise)} each.
                        </p>
                      )}

                      <div className="mt-auto flex flex-wrap items-center gap-5 pt-3">
                        {/* Two submit buttons, one form. No Update step. */}
                        <form
                          action={updateCartItem}
                          className="flex items-center border border-line"
                        >
                          <input type="hidden" name="itemId" value={line.id} />
                          <button
                            type="submit"
                            name="quantity"
                            value={line.quantity - 1}
                            className="inline-flex h-9 w-9 items-center justify-center text-[1rem] leading-none text-graphite transition-colors hover:bg-bone"
                            aria-label={
                              line.quantity === 1
                                ? `Remove ${line.name}`
                                : `Reduce quantity of ${line.name}`
                            }
                          >
                            &minus;
                          </button>
                          <span
                            className="min-w-8 text-center text-[0.8125rem] tabular-nums"
                            aria-label={`Quantity ${line.quantity}`}
                          >
                            {line.quantity}
                          </span>
                          <button
                            type="submit"
                            name="quantity"
                            value={line.quantity + 1}
                            disabled={line.quantity >= line.maxQuantity}
                            className="inline-flex h-9 w-9 items-center justify-center text-[1rem] leading-none text-graphite transition-colors hover:bg-bone disabled:opacity-30"
                            aria-label={`Increase quantity of ${line.name}`}
                          >
                            +
                          </button>
                        </form>

                        <form action={removeCartItem}>
                          <input type="hidden" name="itemId" value={line.id} />
                          <button
                            type="submit"
                            className="eyebrow link-quiet text-stone"
                          >
                            Remove
                          </button>
                        </form>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
              </div>

              {/* Summary */}
              <aside className="lg:sticky lg:top-24 lg:self-start">
                <div className="border-[0.5px] border-line bg-bone p-6">
                  <h2 className="eyebrow text-stone">Summary</h2>

                  <dl className="mt-5 space-y-2.5 text-[0.875rem]">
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
                    <div className="flex justify-between border-t border-line pt-3 text-[1.0625rem]">
                      <dt>Total</dt>
                      <dd className="text-sienna">
                        {formatPrice(totals.totalPaise)}
                      </dd>
                    </div>
                  </dl>

                  {/* Prices include GST, so this explains rather than adds. */}
                  {totals.taxLines.length > 0 && (
                    <dl className="mt-4 space-y-1 border-t border-line pt-4 text-[0.8125rem] text-stone">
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
                        Final GST split is confirmed at checkout, once we know
                        the delivery state.
                      </p>
                    </dl>
                  )}

                  <Link href="/checkout" className="btn-primary tap mt-6 w-full">
                    Checkout
                    <ArrowRightIcon className="btn-arrow h-3.5 w-3.5" />
                  </Link>
                  <div className="mt-5 text-center">
                    <Link href="/shop" className="text-link tap">
                      Continue shopping
                    </Link>
                  </div>
                </div>
              </aside>
            </div>
          )}

          {/* The total and the way out, parked at the bottom of a
              phone screen.
 
              The summary panel is below the items on a phone, so with
              three or four pieces in the bag the Checkout button was
              off the end of a long scroll - and the total, which is
              the number someone is actually deciding on, went with
              it. Outside the ternary above and guarded on its own, so
              an empty bag gets no bar. */}
          {lines.length > 0 && (
            <div className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-line/70 bg-porcelain/95 backdrop-blur-md lg:hidden">
              <div className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="eyebrow text-stone">Total</p>
                  <p className="mt-1 text-[0.9375rem]">
                    {formatPrice(totals.totalPaise)}
                  </p>
                </div>
                <Link
                  href="/checkout"
                  className="btn-primary tap ml-auto min-w-0 flex-1 px-5"
                >
                  Checkout
                  <ArrowRightIcon className="btn-arrow h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          )}

          {suggestions.length > 0 && (
            <div className="mt-20">
              <EditorialHeading
                  eyebrow={
                    lines.length ? 'Also from the studio' : 'Start here'
                  }
                  title={lines.length ? 'You may also' : 'Our'}
                  accent={lines.length ? 'like' : 'bestsellers'}
              />
              <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4 lg:gap-x-6">
                {suggestions.map((product) => (
                  <ProductCard
                    key={product.slug}
                    product={product}
                    quickAdd={false}
                    sizes="(min-width: 768px) 22vw, 50vw"
                  />
                ))}
              </div>
            </div>
          )}
        </div>

      </Section>
      </>
  );
}
