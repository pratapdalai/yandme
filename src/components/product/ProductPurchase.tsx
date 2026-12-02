'use client';

import Link from 'next/link';
import { useActionState, useRef, useState } from 'react';
import { useFormStatus } from 'react-dom';

import { addToCart, type CartActionState } from '@/app/cart/actions';
import { useOpenMiniBagOnAdd } from '@/components/shop/MiniBag';

import { WhatsAppIcon } from '@/components/ui/Icons';
import type { ProductView, Size } from '@/db/queries/catalogue';
import { formatPrice } from '@/lib/format';
import { useSettings, useWhatsAppLink } from '@/components/SettingsProvider';
import { productOrderMessage } from '@/lib/whatsapp';

function AddToBagButton({
  disabled,
  onGuard,
}: {
  disabled: boolean;
  onGuard: () => boolean;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      onClick={(event) => {
        // Block the submit rather than the server rejecting it, so the
        // size selector can scroll itself into view and say why.
        if (!onGuard()) event.preventDefault();
      }}
      disabled={pending}
      aria-disabled={disabled}
      className="btn-offset w-full"
    >
      {pending ? 'Adding…' : 'Add to bag'}
    </button>
  );
}

export function ProductPurchase({ product }: { product: ProductView }) {
  // Only sizes that can actually be bought count. If exactly one is
  // left, choose it for them rather than making them tap it.
  const buyable = product.variants.filter((variant) => variant.inStock);
  const [size, setSize] = useState<Size | null>(
    buyable.length === 1 ? (buyable[0]!.size as Size) : null,
  );
  const [needsSize, setNeedsSize] = useState(false);
  const sizeGroupRef = useRef<HTMLDivElement>(null);
  const [bagState, bagAction, bagPending] = useActionState<CartActionState, FormData>(
    addToCart,
    {},
  );

  /* Opens the mini bag once the add succeeds. Keyed on the
   * action's own timestamp, so adding the same piece twice
   * reopens it. */
  useOpenMiniBagOnAdd(bagState);
  const settings = useSettings();

  const selectedVariant = product.variants.find(
    (variant) => variant.size === size,
  );

  const wa = (message: string) =>
    `https://wa.me/${settings.whatsappNumber.replace(/\D/g, '')}?text=${encodeURIComponent(message)}`;

  const restockLink = wa(
    `Hi ${settings.brandName}! Is the ${product.name} (${product.sku}) coming back in stock?`,
  );
  const helpLink = wa(
    `Hi ${settings.brandName}! Could you help me pick a size for the ${product.name} (${product.sku})?`,
  );
  const orderLink = wa(productOrderMessage(product, size, settings.brandName));

  /** Block the WhatsApp hand-off until a size is picked. */
  function guardSize(event: React.MouseEvent<HTMLAnchorElement>) {
    if (size) return;
    event.preventDefault();
    setNeedsSize(true);
    sizeGroupRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    });
    (
      sizeGroupRef.current?.querySelector('button') as HTMLButtonElement | null
    )?.focus();
  }

  return (
    <>
      {/* Sizes */}
      <div className="mt-8" ref={sizeGroupRef}>
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="eyebrow text-stone" id="size-label">
            Size
          </h2>
          <Link
            href="/size-guide"
            className="link-quiet inline-flex min-h-11 items-center text-[0.8125rem] text-stone"
          >
            Size guide
          </Link>
        </div>

        <div
          className="mt-4 flex flex-wrap gap-2"
          role="group"
          aria-labelledby="size-label"
          aria-describedby={needsSize ? 'size-error' : undefined}
        >
          {product.variants.map((variant) => {
            const selected = variant.size === size;
            const soldOut = !variant.inStock;
            return (
              <button
                key={variant.sku}
                type="button"
                onClick={() => {
                  setSize(variant.size);
                  setNeedsSize(false);
                }}
                aria-pressed={selected}
                disabled={soldOut}
                title={soldOut ? `${variant.size} is sold out` : undefined}
                className={`relative min-w-[3.25rem] border px-4 py-3 text-[0.8125rem] transition-colors duration-300 ease-[var(--ease-luxe)] disabled:cursor-not-allowed ${
                  selected
                    ? 'border-ink bg-ink text-porcelain'
                    : soldOut
                      ? 'border-line/60 text-stone'
                      : 'border-line text-graphite hover:border-ink'
                }`}
              >
                {variant.size}
                {soldOut && (
                  <>
                    {/* A line through the size reads faster than a label */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 m-auto h-px w-[76%] rotate-[-16deg] bg-stone/50"
                    />
                    <span className="sr-only"> (sold out)</span>
                  </>
                )}
              </button>
            );
          })}
        </div>

        {needsSize && (
          <p
            id="size-error"
            role="alert"
            className="mt-3 text-[0.8125rem] text-maroon"
          >
            Please choose a size first.
          </p>
        )}
      </div>

      {/* Buy */}
      <div className="mt-8 space-y-3">
        {product.inStock && (
          <form id="add-to-bag" action={bagAction}>
            <input
              type="hidden"
              name="variantId"
              value={selectedVariant?.id ?? ''}
            />
            <AddToBagButton
              disabled={!selectedVariant}
              onGuard={() => {
                if (selectedVariant) return true;
                setNeedsSize(true);
                sizeGroupRef.current?.scrollIntoView({
                  behavior: 'smooth',
                  block: 'center',
                });
                return false;
              }}
            />
          </form>
        )}

        {bagState.error && (
          <p role="alert" className="text-[0.8125rem] text-maroon">
            {bagState.error}
          </p>
        )}
        {bagState.added && (
          <p role="status" className="flex flex-wrap items-center gap-2 text-[0.8125rem] text-graphite">
            <span>{bagState.added} is in your bag.</span>
            <Link href="/cart" className="link-quiet text-sienna">
              View bag
            </Link>
          </p>
        )}

        {product.inStock ? (
          <a
            href={orderLink}
            target="_blank"
            rel="noopener noreferrer"
            onClick={guardSize}
            className="btn btn-whatsapp w-full"
          >
            <WhatsAppIcon className="h-4 w-4" />
            Order on WhatsApp
          </a>
        ) : (
          <a
            href={restockLink}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-outline w-full"
          >
            <WhatsAppIcon className="h-4 w-4" />
            Ask about a restock
          </a>
        )}

        <a
          href={helpLink}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-outline w-full"
        >
          Ask for styling or sizing help
        </a>

        <p className="pt-1 text-center text-[0.8125rem] leading-relaxed text-stone">
          Tapping Order opens WhatsApp with this piece, its style code and your
          size already written out. We confirm availability and payment there.
        </p>
      </div>

      {/* Sticky order bar - phones only */}
      <div className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-line/70 bg-porcelain/95 backdrop-blur-md lg:hidden">
        <div className="flex items-center gap-3 px-4 py-3">
          <div className="min-w-0 shrink">
            <p className="truncate text-[0.8125rem]">{product.name}</p>
            <p className="text-[0.8125rem] text-stone">
              {formatPrice(product.pricePaise)}
              {size ? ` · ${size}` : ''}
            </p>
          </div>
          {product.inStock ? (
            <>
              {/*
                One main action, and it is the one that buys.

                The bar used to lead with WhatsApp, so the first thing
                a thumb reached for took the reader off the site before
                the bag had anything in it. Add to bag is the button
                now, in the same gold with the same offset shadow as
                the one up the page, because the treatment is how you
                know which control buys. WhatsApp keeps a place beside
                it as a glyph - enough for an action everyone here
                already knows is available.

                It submits the form above by id rather than carrying a
                second one of its own, so there is one action, one
                hidden variantId and one set of rules about sizes.
              */}
              <button
                type="submit"
                form="add-to-bag"
                onClick={(event) => {
                  if (size) return;
                  event.preventDefault();
                  setNeedsSize(true);
                  sizeGroupRef.current?.scrollIntoView({
                    behavior: 'smooth',
                    block: 'center',
                  });
                }}
                disabled={bagPending}
                aria-disabled={!selectedVariant}
                className="btn-offset ml-auto min-w-0 flex-1 px-4"
              >
                {bagPending ? 'Adding…' : size ? 'Add to bag' : 'Select a size'}
              </button>
              <a
                href={orderLink}
                target="_blank"
                rel="noopener noreferrer"
                onClick={guardSize}
                aria-label="Order on WhatsApp"
                className="tap inline-flex shrink-0 items-center justify-center border border-line text-whatsapp transition-colors duration-300 hover:border-ink"
              >
                <WhatsAppIcon className="h-5 w-5" />
              </a>
            </>
          ) : (
            <a
              href={restockLink}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-outline ml-auto shrink-0 px-5"
            >
              Restock
            </a>
          )}
        </div>
      </div>
      {/* Spacer so the bar never covers the end of the page */}
      <div
        aria-hidden="true"
        className="h-20 lg:hidden"
        style={{ height: 'calc(5rem + env(safe-area-inset-bottom))' }}
      />
    </>
  );
}
