'use client';

import { useEffect, useState } from 'react';

/* ==================================================================
 *  Overlay bookkeeping
 *  ------------------------------------------------------------------
 *  One place that knows whether anything is covering the page, and one
 *  way of holding the page still while it is.
 *
 *  Five components were locking scroll with their own copy of the same
 *  four lines - the mobile menu, the search panel, the lookbook
 *  lightbox, the filter sheet and the mini bag. Each worked alone, and
 *  together they had two problems:
 *
 *  1. The one that closed FIRST released the lock, even if another was
 *     still open. Open the filter sheet, add to bag from behind it,
 *     close the mini bag, and the page scrolls again under a sheet
 *     that is still there. Hence the counter rather than a boolean.
 *
 *  2. Nothing else could ask. The floating WhatsApp button needs to
 *     know, so that it does not sit on top of a sheet.
 *
 *  ------------------------------------------------------------------
 *  HOW THE LOCK WORKS, AND THE TWO IT IS NOT
 *
 *  Three approaches were measured on /shop at scrollY 1000, against
 *  three things that all have to hold at once: the sticky header stays
 *  on screen, the page does not move sideways, and the reader is in
 *  the same place afterwards.
 *
 *    overflow:hidden on <html>   header at -964px, 15px narrower
 *    overflow:hidden on <body>   all three held in Chromium
 *    position:fixed on <body>    all three held
 *
 *  The <html> lock is the one this file used to do, and it is wrong in
 *  a way that is invisible until you open something from halfway down
 *  a page: making the root element a non-scrolling box takes away the
 *  scrollport the header is sticky against, so the header drops back
 *  to its static position a thousand pixels up and goes off screen
 *  with the search panel attached to it. Reserving the scrollbar
 *  gutter on a box that no longer has a scrollbar took another 15px
 *  off the width, which is the pale strip down the right-hand edge.
 *
 *  <body> fixed is chosen over <body> overflow:hidden because iOS
 *  Safari ignores the second one - the page behind a bottom sheet
 *  scrolls anyway, which is the single most common place this is
 *  noticed.
 *
 *  Its one cost is that fixing <body> takes the document out of flow,
 *  so the page has no height for as long as the lock is held, and
 *  restoring the offset afterwards is a race: ask the browser to
 *  scroll before it has re-laid the page out and the offset is clamped
 *  to a page that is momentarily one viewport tall. An earlier attempt
 *  at this landed on 6px instead of 600. Reading offsetHeight forces
 *  the layout to happen first, which is the whole fix.
 * ================================================================== */

let openCount = 0;
let lockedScrollY = 0;
const listeners = new Set<(open: boolean) => void>();

const restore = {
  position: '',
  top: '',
  left: '',
  right: '',
  width: '',
};

function publish() {
  const open = openCount > 0;
  for (const listener of listeners) listener(open);
}

function lockPage() {
  lockedScrollY = window.scrollY;
  const { style } = document.body;

  restore.position = style.position;
  restore.top = style.top;
  restore.left = style.left;
  restore.right = style.right;
  restore.width = style.width;

  style.position = 'fixed';
  style.top = `-${lockedScrollY}px`;
  style.left = '0';
  style.right = '0';
  style.width = '100%';
}

function unlockPage() {
  const { style } = document.body;
  style.position = restore.position;
  style.top = restore.top;
  style.left = restore.left;
  style.right = restore.right;
  style.width = restore.width;

  /* Force the layout before asking for the scroll - see the note
   * above. The void is the point; the value is not used. */
  void document.body.offsetHeight;

  /* 'instant' because the document sets scroll-behavior: smooth, and
   * animating back to where the reader already thinks they are is a
   * second of the page sliding for no reason. */
  window.scrollTo({ top: lockedScrollY, left: 0, behavior: 'instant' });
}

/**
 * Call with `true` while an overlay is on screen.
 *
 * Holds the page behind it still and counts, so nested or overlapping
 * overlays release the lock only when the last one goes.
 */
export function useOverlay(open: boolean): void {
  useEffect(() => {
    if (!open) return;

    if (openCount === 0) lockPage();
    openCount += 1;
    publish();

    return () => {
      openCount -= 1;
      if (openCount === 0) unlockPage();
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
