'use client';

import Link from 'next/link';
import { useActionState, useState } from 'react';
import { useFormStatus } from 'react-dom';

import { addToCart, type CartActionState } from '@/app/cart/actions';
import { useOpenMiniBagOnAdd } from '@/components/shop/MiniBag';
import { CloseIcon, PlusIcon } from '@/components/ui/Icons';
import { formatPrice } from '@/lib/format';
import { useOverlay } from '@/lib/use-overlay';

/* ==================================================================
 *  QuickAdd
 *  ------------------------------------------------------------------
 *  The size row that slides out of the bottom of a product card.
 *
 *  It posts to the same addToCart server action the product page uses,
 *  so stock checks, row locking and pricing all happen in one place.
 *  Nothing about the price is sent from here - the action reads it
 *  from the database, because a hidden input is a suggestion from the
 *  browser rather than a fact.
 *
 *  On a touch screen there is no hover to reveal the bar, so the card
 *  shows a "+" chip - and tapping it opens a bottom SHEET rather than
 *  the in-card bar.
 *
 *  The bar works on a 300px-wide card with a mouse because a cursor can
 *  hit a 44px target in a strip 40px tall. A thumb covers most of that
 *  strip, and the sizes sit directly above the card's own link, so a
 *  near miss navigates to the product instead of adding to the bag. A
 *  sheet gives the sizes the whole width of the screen and puts them
 *  where a thumb already is.
 * ================================================================== */

export type QuickAddVariant = {
  id: number;
  size: string;
  inStock: boolean;
};

function SizeButton({ variant }: { variant: QuickAddVariant }) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      name="variantId"
      value={variant.id}
      disabled={!variant.inStock || pending}
      aria-label={
        variant.inStock
          ? `Add size ${variant.size} to bag`
          : `Size ${variant.size} is sold out`
      }
      className="inline-flex min-h-11 min-w-11 items-center justify-center border border-current/30 px-2 text-[0.8125rem] leading-none transition-colors duration-300 hover:border-current disabled:cursor-not-allowed disabled:opacity-35"
    >
      {variant.size}
    </button>
  );
}

export function QuickAdd({
  variants,
  productName,
  pricePaise,
}: {
  variants: QuickAddVariant[];
  productName: string;
  /** Shown in the sheet, so the choice is made with the price in view. */
  pricePaise: number;
}) {
  const [state, formAction] = useActionState<CartActionState, FormData>(
    addToCart,
    {},
  );

  /* Opens the mini bag once the add succeeds. Keyed on the
   * action's own timestamp, so adding the same piece twice
   * reopens it. */
  useOpenMiniBagOnAdd(state);
  const [open, setOpen] = useState(false);

  /* Only ever true on a touch screen: the chip that sets it does
   * not exist where there is a hover to use instead. */
  useOverlay(open);

  const buyable = variants.filter((variant) => variant.inStock);
  if (!buyable.length) return null;

  return (
    <>
      {/* Touch screens: a chip that toggles the bar, since there is no
          hover to reveal it. Hidden wherever a real pointer exists. */}
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label={`Quick add ${productName}`}
        /* No `inline-flex` here on purpose. .quick-add-chip is what
           decides whether this exists at all, and a display utility
           would come from a layer that beats it - which is why the
           chip was showing on desktop beside the hover bar it is the
           alternative to. The chip's own rule sets display both ways. */
        className="quick-add-chip absolute bottom-1.5 right-1.5 z-10 h-11 w-11 items-center justify-center rounded-full bg-porcelain text-ink"
      >
        <PlusIcon
          className={`h-4 w-4 transition-transform duration-300 ${
            open ? 'rotate-45' : ''
          }`}
        />
      </button>

      {/* Hover devices only now - the touch path is the sheet
          below, so this no longer takes `quick-add-open`. */}
      <div className="quick-add z-10 bg-porcelain/95 text-ink backdrop-blur-sm">
        <form action={formAction} className="flex flex-col gap-1.5 p-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="eyebrow text-[0.8125rem] text-stone">
              Quick add
            </span>
            {state.added && (
              <Link
                href="/cart"
                className="text-[0.8125rem] text-sienna underline"
              >
                View bag
              </Link>
            )}
          </div>

          <div className="flex flex-wrap gap-1">
            {variants.map((variant) => (
              <SizeButton key={variant.id} variant={variant} />
            ))}
          </div>

          {state.error && (
            <p role="alert" className="text-[0.8125rem] text-maroon">
              {state.error}
            </p>
          )}
        </form>
      </div>

      {/* Touch: a sheet from the bottom, using the same backdrop and
          rise as the mini bag and the filter sheet. */}
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Choose a size for ${productName}`}
          className="fixed inset-0 z-[60] flex items-end"
        >
          <button
            type="button"
            aria-label="Close size picker"
            onClick={() => setOpen(false)}
            className="sheet-backdrop absolute inset-0 cursor-default"
          />

          <div className="sheet-panel-up safe-panel relative w-full bg-porcelain text-ink">
            <div className="flex items-start justify-between gap-4 border-b border-line/70 px-5 py-4">
              <div className="min-w-0">
                <p className="eyebrow text-stone">Select size</p>
                <p className="font-display mt-1.5 truncate text-[1.0625rem]">
                  {productName}
                </p>
                <p className="mt-1 text-[0.9375rem] text-sienna">
                  {formatPrice(pricePaise)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close"
                className="tap -mr-2 -mt-2 inline-flex items-center justify-center text-stone transition-colors duration-300 hover:text-ink"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>

            <form action={formAction} className="px-5 py-5">
              <div className="flex flex-wrap gap-2">
                {variants.map((variant) => (
                  <SizeButton key={variant.id} variant={variant} />
                ))}
              </div>

              {state.error && (
                <p role="alert" className="field-error">
                  {state.error}
                </p>
              )}
            </form>
          </div>
        </div>
      )}
    </>
  );
}
