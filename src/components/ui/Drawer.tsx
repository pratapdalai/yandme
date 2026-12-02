'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';

import { CloseIcon } from '@/components/ui/Icons';
import { useFocusTrap } from '@/lib/use-focus-trap';
import { useOverlay } from '@/lib/use-overlay';

/* ==================================================================
 *  Drawer
 *  ------------------------------------------------------------------
 *  A panel that slides in from the right on a desktop and up from the
 *  bottom on a phone, for content that belongs beside the page rather
 *  than instead of it.
 *
 *  It reuses .sheet-backdrop and .sheet-panel, which already do both
 *  of those - the same 250ms ease-out as the filter sheet, the quick
 *  add sheet and the mini bag - so there is one open/close motion on
 *  the site rather than one per component.
 *
 *  The mini bag keeps its own panel rather than being folded in here.
 *  It is opened from a context by whatever just added to the bag, and
 *  it hands focus back to the bag link in the header when the button
 *  that opened it has been re-rendered away. Both of those are its
 *  own, and generalising them would make this component carry two
 *  cases to serve one caller.
 * ================================================================== */

export function Drawer({
  open,
  onClose,
  title,
  children,
  /** Width of the panel from 640px up. Full width below that. */
  width = 'sm:w-[34rem]',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  width?: string;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const previouslyFocused = useRef<HTMLElement | null>(null);
  const titleId = useId();

  useOverlay(open);
  useFocusTrap(open, panelRef);

  useEffect(() => {
    if (!open) return;

    previouslyFocused.current = document.activeElement as HTMLElement | null;
    closeRef.current?.focus({ preventScroll: true });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    document.addEventListener('keydown', onKeyDown);

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      /* Only if it is still there and still takes focus. The control
       * that opened a drawer is usually still on the page, but a
       * re-render can replace it, and focus() on a detached node
       * silently does nothing and drops a keyboard user at the top. */
      const prior = previouslyFocused.current;
      if (prior?.isConnected) prior.focus({ preventScroll: true });
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-end sm:items-stretch"
      role="presentation"
    >
      {/* A button rather than a div with onClick, so "click outside to
          close" is also "Tab to it and press Enter". */}
      <button
        type="button"
        onClick={onClose}
        aria-label={`Close ${title.toLowerCase()}`}
        className="sheet-backdrop absolute inset-0 cursor-default"
      />

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`sheet-panel relative flex max-h-[85svh] w-full flex-col bg-porcelain sm:h-full sm:max-h-none ${width}`}
      >
        <div className="flex items-center justify-between gap-4 border-b border-line/70 px-5 py-4">
          <h2 id={titleId} className="font-display text-[1.25rem]">
            {title}
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="tap -mr-2 inline-flex items-center justify-center text-graphite transition-colors duration-300 hover:text-ink"
          >
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>

        <div className="no-scrollbar flex-1 overflow-y-auto px-5 py-6">
          {children}
        </div>
      </div>
    </div>
  );
}
