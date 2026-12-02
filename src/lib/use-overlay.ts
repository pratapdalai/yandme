'use client';

import { useEffect, useState } from 'react';

/* ==================================================================
 *  Overlay bookkeeping
 *  ------------------------------------------------------------------
 *  One place that knows whether anything is covering the page.
 *
 *  Five components were locking body scroll with their own copy of the
 *  same four lines - the mobile menu, the search panel, the lookbook
 *  lightbox, the filter sheet and the mini bag. Each worked alone, and
 *  together they had two problems:
 *
 *  1. The one that closed FIRST restored the scroll position, even if
 *     another was still open. Open the filter sheet, add to bag from
 *     behind it, close the mini bag, and the page scrolls again under a
 *     sheet that is still there. Hence the counter rather than a
 *     boolean.
 *
 *  2. Nothing else could ask. The floating WhatsApp button needs to
 *     know, so that it does not sit on top of a sheet.
 * ================================================================== */

let openCount = 0;
let restoreOverflow = '';
let restoreGutter = '';
const listeners = new Set<(open: boolean) => void>();

function publish() {
  const open = openCount > 0;
  for (const listener of listeners) listener(open);
}

/**
 * Call with `true` while an overlay is on screen.
 *
 * Locks the page behind it and counts, so nested or overlapping
 * overlays release the lock only when the last one goes.
 */
export function useOverlay(open: boolean): void {
  useEffect(() => {
    if (!open) return;

    if (openCount === 0) {
      /* Lock on the scrolling element, and leave the document's height
       * alone.
       *
       * Two approaches were measured here. `overflow: hidden` on BODY
       * discards the scroll position outright - 600px before opening a
       * sheet, 6px after - which sent the page back to the top every
       * time anyone opened the menu. `position: fixed` on body keeps
       * the view but collapses the document, so restoring the offset
       * afterwards is a race against relayout: it worked for the menu
       * and still landed on 6px for the shop, where the grid is still
       * settling a frame later.
       *
       * Locking the root element scrolls nothing and resizes nothing,
       * so there is no position to put back. scrollbar-gutter keeps the
       * desktop layout from shifting sideways as the bar goes. */
      const { style } = document.documentElement;
      restoreOverflow = style.overflow;
      restoreGutter = style.scrollbarGutter;
      style.overflow = 'hidden';
      style.scrollbarGutter = 'stable';
    }
    openCount += 1;
    publish();

    return () => {
      openCount -= 1;
      if (openCount === 0) {
        const { style } = document.documentElement;
        style.overflow = restoreOverflow;
        style.scrollbarGutter = restoreGutter;
      }
      publish();
    };
  }, [open]);
}

/** True while anything registered through `useOverlay` is on screen. */
export function useAnyOverlayOpen(): boolean {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    /* Sync on mount as well as subscribing: an overlay can already be
     * open by the time a late component mounts. */
    setOpen(openCount > 0);
    listeners.add(setOpen);
    return () => {
      listeners.delete(setOpen);
    };
  }, []);

  return open;
}
