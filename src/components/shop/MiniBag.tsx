'use client';

import Image from 'next/image';
import Link from 'next/link';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import type { MiniBagLine } from '@/app/cart/actions';
import { FreeShippingBar } from '@/components/ui/FreeShippingBar';
import { ArrowRightIcon, CloseIcon } from '@/components/ui/Icons';
import { formatPrice } from '@/lib/format';
import { useOverlay } from '@/lib/use-overlay';

/* ==================================================================
 *  Mini bag
 *  ------------------------------------------------------------------
 *  What happens after "Add to bag".
 *
 *  Before this, adding a piece changed a number in the header and
 *  nothing else. On a phone the header count is off screen while you
 *  are looking at a product, so the only feedback was a button that
 *  briefly said "Adding…" - which tells you the click registered, not
 *  that the piece is in the bag.
 *
 *  A panel from the right on desktop, a sheet from the bottom on a
 *  phone. Same component, same state, two positions: the direction of
 *  travel is the only thing that differs, and a sheet is what a thumb
 *  expects at the bottom of a tall screen.
 *
 *  It is filled from the add-to-bag action's own return value, so
 *  there is no second request and nothing on the client that can drift
 *  out of step with the server.
 *
 *  ------------------------------------------------------------------
 *  IT SHOWS THE WHOLE BAG, AND IT DID NOT
 *
 *  The panel used to be handed the one piece just added, and
 *  separately a count and a subtotal for everything in the bag. Those
 *  three facts do not belong on one screen unless they agree: add a
 *  second piece and the panel read "2 pieces in your bag" above a
 *  single photograph, with a subtotal that matched neither that
 *  photograph nor anything else visible. The arithmetic was correct
 *  and the screen was a contradiction, which is worse than being
 *  wrong - someone has to decide which of the two numbers to trust
 *  before they can decide whether to check out.
 *
 *  The action already called getCart() to produce the subtotal, so
 *  every line was in hand and being thrown away. It returns them in
 *  display order now, newest first, with the one just added hoisted
 *  to the top.
 * ================================================================== */

export type MiniBagItem = {
  name: string;
  size: string;
  pricePaise: number;
  image: string | null;
};

type MiniBagState = {
  lines: MiniBagLine[];
  justAddedId?: number;
  itemCount: number;
  subtotalPaise: number;
  shortfallPaise: number;
};

type MiniBagContextValue = {
  open: (state: MiniBagState) => void;
  close: () => void;
};

const MiniBagContext = createContext<MiniBagContextValue | null>(null);

/**
 * Lets any component ask for the panel.
 *
 * Returns a no-op `open` outside the provider rather than throwing, so
 * a card rendered in isolation - a test, a future storybook - still
 * adds to the bag instead of crashing on click.
 */
export function useMiniBag(): MiniBagContextValue {
  return (
    useContext(MiniBagContext) ?? {
      open: () => {},
      close: () => {},
    }
  );
}

/**
 * Opens the panel when an add-to-bag action comes back successful.
 *
 * Keyed on `addedAt` rather than on the state object, so adding the
 * same piece twice reopens the panel - with useActionState the second
 * result can be structurally identical to the first, and an effect
 * watching the object alone would not fire.
 */
export function useOpenMiniBagOnAdd(state: {
  addedAt?: number;
  item?: MiniBagItem;
  lines?: MiniBagLine[];
  justAddedId?: number;
  itemCount?: number;
  subtotalPaise?: number;
  freeShippingShortfallPaise?: number;
}) {
  const { open } = useMiniBag();
  const lastSeen = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (!state.addedAt || state.addedAt === lastSeen.current) return;
    if (!state.item) return;
    lastSeen.current = state.addedAt;

    /* `lines` is what the panel draws. `item` is the fallback for the
     * one case it can be missing - an add whose line the cart read
     * back did not contain, which should not happen and would
     * otherwise open an empty panel over a successful add. */
    const lines: MiniBagLine[] =
      state.lines && state.lines.length > 0
        ? state.lines
        : [
            {
              id: -1,
              name: state.item.name,
              size: state.item.size,
              quantity: 1,
              lineTotalPaise: state.item.pricePaise,
              image: state.item.image,
            },
          ];

    open({
      lines,
      justAddedId: state.justAddedId,
      itemCount: state.itemCount ?? 1,
      subtotalPaise: state.subtotalPaise ?? state.item.pricePaise,
      shortfallPaise: state.freeShippingShortfallPaise ?? 0,
    });
  }, [
    state.addedAt,
    state.item,
    state.lines,
    state.justAddedId,
    state.itemCount,
    state.subtotalPaise,
    state.freeShippingShortfallPaise,
    open,
  ]);
}

export function MiniBagProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<MiniBagState | null>(null);

  const open = useCallback((next: MiniBagState) => setState(next), []);
  const close = useCallback(() => setState(null), []);

  const value = useMemo(() => ({ open, close }), [open, close]);

  return (
    <MiniBagContext.Provider value={value}>
      {children}
      {state && <MiniBagPanel state={state} onClose={close} />}
    </MiniBagContext.Provider>
  );
}

function MiniBagPanel({
  state,
  onClose,
}: {
  state: MiniBagState;
  onClose: () => void;
}) {
  /* Locks the page behind it, counted - see use-overlay. */
  useOverlay(true);

  const panelRef = useRef<HTMLDivElement>(null);
  const previouslyFocused = useRef<HTMLElement | null>(null);

  /* Esc, and focus. Both belong together: a dialog that cannot be
   * dismissed from the keyboard and does not return focus where it
   * found it is a trap rather than a panel. */
  useEffect(() => {
    previouslyFocused.current = document.activeElement as HTMLElement | null;

    const focusables = () =>
      Array.from(
        panelRef.current?.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      );

    focusables()[0]?.focus({ preventScroll: true });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== 'Tab') return;

      /* Keep Tab inside the panel while it is open. Computed per press
       * rather than once, because the contents can change underneath. */
      const items = focusables();
      if (items.length === 0) return;
      const first = items[0]!;
      const last = items[items.length - 1]!;

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus({ preventScroll: true });
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus({ preventScroll: true });
      }
    };

    document.addEventListener('keydown', onKeyDown);

    return () => {
      document.removeEventListener('keydown', onKeyDown);

      /* Give focus back - but only if the element that had it is still
       * in the document.
       *
       * The thing focused when this opened is the Add to bag button,
       * and the action that opened the panel re-renders the form around
       * it, so by the time we close, that node is usually detached.
       * Calling focus() on a detached node silently does nothing and
       * focus lands on <body>, which drops a keyboard user back at the
       * top of the page. The bag link in the header is the honest
       * fallback: it is where the piece just went. */
      const prior = previouslyFocused.current;
      if (prior?.isConnected) prior.focus();

      /* Checking rather than trusting. Being in the document is not the
       * same as being focusable: the element that had focus is the Add
       * to bag button, which is `disabled` while the action is in
       * flight, and focus() on a disabled button silently does nothing.
       * So ask where focus actually went, and if it fell through to
       * <body>, put it on the bag link in the header - which is where
       * the piece just went. */
      if (document.activeElement === document.body || !document.activeElement) {
        document.querySelector<HTMLElement>('header a[href="/cart"]')?.focus();
      }
    };
  }, [onClose]);

  const { lines, justAddedId, itemCount, subtotalPaise, shortfallPaise } =
    state;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-end sm:items-stretch"
      role="presentation"
    >
      {/* Backdrop. A button rather than a div with onClick, so "click
          outside to close" is also "Tab to it and press Enter". */}
      <button
        type="button"
        aria-label="Close the bag"
        onClick={onClose}
        className="sheet-backdrop absolute inset-0 cursor-default"
      />

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="mini-bag-title"
        className="tone-dark sheet-panel relative flex max-h-[85svh] w-full flex-col sm:h-full sm:max-h-none sm:w-[26rem]"
      >
        <div className="flex items-start justify-between gap-4 border-b border-emerald-line/70 p-6">
          <div>
            <p className="eyebrow surface-accent">Added to your bag</p>
            <p id="mini-bag-title" className="font-display mt-2 text-[1.25rem]">
              {itemCount} {itemCount === 1 ? 'piece' : 'pieces'} in your bag
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="tap -mr-2 -mt-2 inline-flex items-center justify-center text-sage transition-colors duration-300 hover:text-gold"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>

        {/* Scrolls, and only this part does: the heading above and the
            totals below stay put, so a bag of nine does not push
            Checkout off the bottom of a phone. */}
        <ul className="flex-1 divide-y divide-emerald-line/50 overflow-y-auto px-6">
          {lines.map((line) => (
            <li key={line.id} className="flex gap-4 py-5">
              <div className="surface-panel relative aspect-[3/4] w-[4.5rem] shrink-0 overflow-hidden">
                {line.image && (
                  <Image
                    src={line.image}
                    alt=""
                    aria-hidden="true"
                    fill
                    sizes="72px"
                    className="object-cover"
                  />
                )}
              </div>
              <div className="min-w-0 flex-1">
                {/* Only on the piece this add put there, and only
                    while the panel is open - it is a note about what
                    just happened, not a property of the line. */}
                {line.id === justAddedId && (
                  <p className="eyebrow surface-accent mb-1.5 text-[0.8125rem]">
                    Just added
                  </p>
                )}
                <p className="font-display text-[1.0625rem] leading-snug">
                  {line.name}
                </p>
                <p className="surface-muted mt-1.5 text-[0.8125rem]">
                  Size {line.size}
                  {line.quantity > 1 ? ` · ${line.quantity}` : ''}
                </p>
                <p className="surface-accent mt-2 text-[0.9375rem]">
                  {formatPrice(line.lineTotalPaise)}
                </p>
              </div>
            </li>
          ))}
        </ul>

        <div className="border-t border-emerald-line/70 p-6">
          {/* Above the subtotal, because it is about the subtotal: the
              number it names is the gap between what the bag comes to
              and what it would have to come to. */}
          <FreeShippingBar
            className="mb-5"
            subtotalPaise={subtotalPaise}
            shortfallPaise={shortfallPaise}
          />

          <p className="flex items-baseline justify-between">
            <span className="eyebrow surface-muted">Subtotal</span>
            <span className="font-display text-[1.25rem]">
              {formatPrice(subtotalPaise)}
            </span>
          </p>
          <p className="surface-muted mt-1.5 text-[0.8125rem]">
            Shipping and tax are worked out at checkout.
          </p>

          <div className="mt-5 grid gap-3">
            <Link href="/checkout" className="btn-primary tap w-full">
              Checkout
              <ArrowRightIcon className="btn-arrow h-3.5 w-3.5" />
            </Link>
            <Link href="/cart" className="btn-secondary tap w-full">
              View bag
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
