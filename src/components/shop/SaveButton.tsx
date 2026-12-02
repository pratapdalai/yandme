'use client';

import { useState } from 'react';

import { useWishlist } from '@/components/shop/WishlistProvider';
import { HeartIcon } from '@/components/ui/Icons';

/* ==================================================================
 *  SaveButton
 *  ------------------------------------------------------------------
 *  The heart on a product card. Always visible rather than revealed
 *  on hover: on a touch screen there is no hover, and a control you
 *  cannot find is not a control.
 *
 *  `aria-pressed` carries the state, so a screen reader hears "saved"
 *  or "not saved" rather than relying on the fill of the icon.
 * ================================================================== */

export function SaveButton({ slug, name }: { slug: string; name: string }) {
  const { has, toggle, ready } = useWishlist();
  const saved = ready && has(slug);

  /* A counter, not a boolean, and it keys the icon.
   *
   * Restarting a CSS animation on an element that is already on screen
   * needs the element replaced, and `key` is how React is asked to do
   * that - so saving the same piece twice pops twice. It starts at 0
   * and the class is only applied above 0, because a list restored
   * from storage would otherwise pop every saved heart on page load,
   * which is a dozen hearts beating at a reader who did nothing. */
  const [taps, setTaps] = useState(0);

  return (
    <button
      type="button"
      onClick={() => {
        toggle(slug);
        setTaps((count) => count + 1);
      }}
      aria-pressed={saved}
      aria-label={saved ? `Remove ${name} from saved` : `Save ${name}`}
      className="absolute right-1.5 top-1.5 z-[3] inline-flex h-11 w-11 items-center justify-center rounded-full bg-porcelain/90 text-ink transition-colors duration-300 hover:text-sienna"
    >
      <HeartIcon
        key={taps}
        filled={saved}
        className={`h-4 w-4 ${saved ? 'heart-saved' : ''} ${
          taps > 0 ? 'heart-pop' : ''
        }`}
      />
    </button>
  );
}
