'use client';

import Link from 'next/link';
import { useActionState, useEffect, useRef, useState } from 'react';
import { useFormStatus } from 'react-dom';

import { addToCart, type CartActionState } from '@/app/cart/actions';
import { useOpenMiniBagOnAdd } from '@/components/shop/MiniBag';
import { SizeGuideDrawer } from '@/components/product/SizeGuideDrawer';

import { WhatsAppIcon } from '@/components/ui/Icons';
import type { ProductView, Size } from '@/db/queries/catalogue';
import { formatPrice } from '@/lib/format';
import { useSettings, useWhatsAppLink } from '@/components/SettingsProvider';
import { productOrderMessage } from '@/lib/whatsapp';

/**
 * The one button that buys.
 *
 * It reads "Select a size" until a size is chosen and carries the
 * lower opacity of a disabled control while it does - but it is NOT
 * disabled, because a disabled button cannot be clicked and therefore
 * cannot explain itself. Clicking it scrolls the size row into view
 * and says why, which is the only useful thing it could do.
 *
 * The same wording as the sticky bar, deliberately: two controls that
 * do the same thing and are labelled differently read as two things.
 */
function AddToBagButton({
  hasSize,
  onGuard,
}: {
  hasSize: boolean;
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
      aria-disabled={!hasSize}
      className={`btn-offset w-full ${hasSize ? '' : 'opacity-60'}`}
    >
      {pending ? 'Adding…' : hasSize ? 'Add to bag' : 'Select a size'}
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

  const formRef = useRef<HTMLFormElement>(null);

  /* Is the real Add to bag on screen?
   *
   * The two sticky bars exist to put that button back when it is not,
   * so while it IS there they are a duplicate of a control already in
   * front of the reader - and on a phone that duplicate was parked
   * over the last 80px of the page whatever you were reading.
   *
   * Starts true, so a reader who lands at the top of the page never
   * sees a bar flash in and out before the observer has reported. */
  const [buyInView, setBuyInView] = useState(true);

  useEffect(() => {
    const node = formRef.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      ([entry]) => setBuyInView(Boolean(entry?.isIntersecting)),
      /* A little of the button showing counts as showing. Without the
       * margin the bars appear while its last few pixels are still
       * visible, which looks like a flicker rather than a hand-over. */
      { rootMargin: '-72px 0px -16px 0px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  /** Shared by both bars: buy, or explain why not yet. */
  function onBarBuy(event: React.MouseEvent<HTMLButtonElement>) {
    if (size) return;
    event.preventDefault();
    setNeedsSize(true);
    sizeGroupRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    });
  }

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
          <SizeGuideDrawer />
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
          <form id="add-to-bag" ref={formRef} action={bagAction}>
            <input
              type="hidden"
              name="variantId"
              value={selectedVariant?.id ?? ''}
            />
            <AddToBagButton
              hasSize={Boolean(selectedVariant)}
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

        {/* One primary, one secondary, one link.
 
            Three full-width buttons stacked gave three things the same
            weight, so the page offered no opinion about which one to
            press. The gold block buys; WhatsApp is the same box
            outlined; asking a question is a link, because it is a
            question rather than an action on this piece. */}
        {product.inStock ? (
          <a
            href={orderLink}
            target="_blank"
            rel="noopener noreferrer"
            onClick={guardSize}
            className="btn-secondary w-full"
          >
            <WhatsAppIcon className="h-4 w-4" />
            Order on WhatsApp
          </a>
        ) : (
          <a
            href={restockLink}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-secondary w-full"
          >
            <WhatsAppIcon className="h-4 w-4" />
            Ask about a restock
          </a>
        )}

        <p className="pt-1 text-center">
          <a
            href={helpLink}
            target="_blank"
            rel="noopener noreferrer"
            className="link-quiet inline-flex min-h-11 items-center text-[0.875rem] text-graphite"
          >
            Ask for styling or sizing help
          </a>
        </p>

        <p className="pt-1 text-center text-[0.8125rem] leading-relaxed text-stone">
          Tapping Order opens WhatsApp with this piece, its style code and your
          size already written out. We confirm availability and payment there.
        </p>
      </div>

      {/* The bars that follow the reader.
 
          Both appear only once the real Add to bag has gone off the
          top of the screen, which is the whole justification for them:
          while the button is in view they are a second copy of a
          control already on the page, and on a phone that second copy
          sat permanently over the last 80px of every product page.
 
          One observer, two bars. The phone gets the bottom bar it
          already had; a desktop gets a slim one under the header,
          because there the button scrolls away while the details
          column keeps going into the accordions. */}
      {product.inStock && (
        <>
          {/* Desktop: slim, under the header. */}
          <div
            aria-hidden={buyInView ? true : undefined}
            className={`fixed inset-x-0 z-30 hidden border-b border-line/70 bg-porcelain/95 backdrop-blur-md transition-all duration-300 ease-[var(--ease-luxe)] lg:block ${
              buyInView
                ? 'pointer-events-none -translate-y-2 opacity-0'
                : 'translate-y-0 opacity-100'
            }`}
            style={{ top: 'var(--header-h)' }}
          >
            <div className="shell flex items-center gap-6 py-2">
              <p className="min-w-0 flex-1 truncate text-[0.9375rem]">
                {product.name}
              </p>
              <p className="shrink-0 text-[0.9375rem] text-stone">
                {formatPrice(product.pricePaise)}
                {size ? ` · ${size}` : ''}
              </p>
              <button
                type="submit"
                form="add-to-bag"
                tabIndex={buyInView ? -1 : undefined}
                onClick={onBarBuy}
                disabled={bagPending}
                aria-disabled={!selectedVariant}
                className={`btn-offset shrink-0 px-6 ${size ? '' : 'opacity-60'}`}
              >
                {bagPending ? 'Adding…' : size ? 'Add to bag' : 'Select a size'}
              </button>
            </div>
          </div>

          {/* Phone: the bottom bar. */}
          <div
            aria-hidden={buyInView ? true : undefined}
            className={`safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-line/70 bg-porcelain/95 backdrop-blur-md transition-all duration-300 ease-[var(--ease-luxe)] lg:hidden ${
              buyInView
                ? 'pointer-events-none translate-y-3 opacity-0'
                : 'translate-y-0 opacity-100'
            }`}
          >
            <div className="flex items-center gap-3 px-4 py-3">
              <div className="min-w-0 shrink">
                <p className="truncate text-[0.8125rem]">{product.name}</p>
                <p className="text-[0.8125rem] text-stone">
                  {formatPrice(product.pricePaise)}
                  {size ? ` · ${size}` : ''}
                </p>
              </div>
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
                tabIndex={buyInView ? -1 : undefined}
                onClick={onBarBuy}
                disabled={bagPending}
                aria-disabled={!selectedVariant}
                className={`btn-offset ml-auto min-w-0 flex-1 px-4 ${
                  size ? '' : 'opacity-60'
                }`}
              >
                {bagPending ? 'Adding…' : size ? 'Add to bag' : 'Select a size'}
              </button>
              <a
                href={orderLink}
                target="_blank"
                rel="noopener noreferrer"
                onClick={guardSize}
                tabIndex={buyInView ? -1 : undefined}
                aria-label="Order on WhatsApp"
                className="tap inline-flex shrink-0 items-center justify-center border border-line text-whatsapp transition-colors duration-300 hover:border-ink"
              >
                <WhatsAppIcon className="h-5 w-5" />
              </a>
            </div>
          </div>
        </>
      )}
    </>
  );
}
