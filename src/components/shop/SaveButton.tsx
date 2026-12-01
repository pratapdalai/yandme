'use client';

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

  return (
    <button
      type="button"
      onClick={() => toggle(slug)}
      aria-pressed={saved}
      aria-label={saved ? `Remove ${name} from saved` : `Save ${name}`}
      className="absolute right-1.5 top-1.5 z-[3] inline-flex h-11 w-11 items-center justify-center rounded-full bg-porcelain/90 text-ink transition-colors duration-300 hover:text-sienna"
    >
      <HeartIcon
        filled={saved}
        className={`h-4 w-4 ${saved ? 'text-sienna' : ''}`}
      />
    </button>
  );
}
