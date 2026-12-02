'use client';

import { useEffect, type RefObject } from 'react';

/**
 * Keeps Tab inside an open dialog.
 *
 * Lived inside Header.tsx, where it was written for the menu and the
 * search panel. The size guide drawer and the product lightbox need
 * exactly the same thing, and a focus trap is the kind of code that
 * should exist once - the second copy is the one that quietly loses a
 * case the first one fixed.
 */
export function useFocusTrap(
  active: boolean,
  containerRef: RefObject<HTMLElement | null>,
) {
  useEffect(() => {
    if (!active) return;
    const node = containerRef.current;
    if (!node) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;

      /* Queried on each keypress rather than once: the search panel's
       * suggestion list grows as you type, and a list captured on open
       * would send Tab to an element that is no longer there. */
      const focusable = node.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (!focusable.length) return;

      const first = focusable[0]!;
      const last = focusable[focusable.length - 1]!;
      const current = document.activeElement;

      if (event.shiftKey && current === first) {
        event.preventDefault();
        last.focus({ preventScroll: true });
      } else if (!event.shiftKey && current === last) {
        event.preventDefault();
        first.focus({ preventScroll: true });
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [active, containerRef]);
}
