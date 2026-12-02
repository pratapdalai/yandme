'use client';

import Link from 'next/link';
import { useActionState, useState } from 'react';
import { useFormStatus } from 'react-dom';

import { addToCart, type CartActionState } from '@/app/cart/actions';
import { useOpenMiniBagOnAdd } from '@/components/shop/MiniBag';
import { PlusIcon } from '@/components/ui/Icons';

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
 *  shows a "+" chip that toggles it instead.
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
}: {
  variants: QuickAddVariant[];
  productName: string;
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
        className="quick-add-chip absolute bottom-1.5 right-1.5 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full bg-porcelain text-ink"
      >
        <PlusIcon
          className={`h-4 w-4 transition-transform duration-300 ${
            open ? 'rotate-45' : ''
          }`}
        />
      </button>

      <div
        className={`quick-add z-10 bg-porcelain/95 text-ink backdrop-blur-sm ${
          open ? 'quick-add-open' : ''
        }`}
      >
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
    </>
  );
}
