'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';

/* ==================================================================
 *  ScrollToTop
 *  ------------------------------------------------------------------
 *  Every forward navigation ends at the top of the page.
 *
 *  It did not. Clicking a header or footer link from 800px down landed
 *  the new page at scrollY 101 - measured, consistently - with the
 *  announcement bar scrolled away and the breadcrumb hidden under the
 *  sticky header. 101 is exactly the height of the announcement bar
 *  plus the header, which is where <main> starts: the router had
 *  scrolled the new content's first element to the top of the
 *  viewport, which is the right instinct on a page with no sticky
 *  furniture above it and the wrong one here.
 *
 *  Three things this must NOT break:
 *
 *  1. Back and forward. The browser restores a scroll position for
 *     those, and overriding it loses the reader's place in a list they
 *     were halfway down. popstate fires before React re-renders with
 *     the new pathname, so a flag set there is still true when the
 *     effect below runs, and the effect stands down.
 *
 *  2. Hash links. /contact#faq must land on the FAQ, not at the top.
 *     The heading carries its own scroll-margin-top to clear the
 *     header; this only has to stay out of the way.
 *
 *  3. Filtering. The shop rewrites the query string on every filter
 *     change, and sending the reader to the top each time would be its
 *     own bug. This watches the pathname alone, so a query-string
 *     change does not reach it - the shop scrolls its own toolbar into
 *     view instead.
 * ================================================================== */

export function ScrollToTop() {
  const pathname = usePathname();
  const cameFromHistory = useRef(false);
  const firstRender = useRef(true);

  useEffect(() => {
    const onPopState = () => {
      cameFromHistory.current = true;
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    /* A full page load is already at the right place - or at an anchor
     * the browser has just honoured. Either way, not ours to move. */
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }

    if (cameFromHistory.current) {
      cameFromHistory.current = false;
      return;
    }

    if (window.location.hash) return;

    /* 'instant' on purpose. The document sets scroll-behavior: smooth,
     * which is right for an anchor inside a page and wrong for a
     * navigation - it animates the new page up from wherever the old
     * one was left, through content that is already gone. */
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname]);

  return null;
}
