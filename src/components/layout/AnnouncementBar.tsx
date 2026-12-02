'use client';

import { useEffect, useState } from 'react';
import { useSettings } from '@/components/SettingsProvider';

/* ==================================================================
 *  Announcement bar
 *  ------------------------------------------------------------------
 *  One message at a time, and only ever one.
 *
 *  This used to render EVERY message stacked on top of each other and
 *  cross-fade between them over 700ms, which meant the outgoing and
 *  incoming lines were both on screen, overlapping, for the whole of
 *  that - two sentences printed through each other in a 36px strip.
 *
 *  Now a single paragraph fades out, the text is swapped while it is
 *  invisible, and it fades back in. The swap happening at zero opacity
 *  is what guarantees the two are never both legible, rather than
 *  merely being hard to notice.
 * ================================================================== */

const ROTATE_MS = 5200;
/** One leg of the fade. Out, swap, in - so a change costs twice this. */
const FADE_MS = 350;

export function AnnouncementBar() {
  const messages = useSettings().announcements;
  const [index, setIndex] = useState(0);
  const [shown, setShown] = useState(true);

  useEffect(() => {
    if (messages.length < 2) return;

    const advance = () => setIndex((i) => (i + 1) % messages.length);

    /* Reduced motion still rotates - the information is the point, the
     * animation is not - it simply swaps outright with nothing to look
     * at in between. */
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (reduce.matches) {
      const plain = window.setInterval(advance, ROTATE_MS);
      return () => window.clearInterval(plain);
    }

    let swap: number | undefined;
    const tick = window.setInterval(() => {
      setShown(false);
      swap = window.setTimeout(() => {
        advance();
        setShown(true);
      }, FADE_MS);
    }, ROTATE_MS);

    return () => {
      window.clearInterval(tick);
      window.clearTimeout(swap);
    };
  }, [messages.length]);

  const message = messages[index];
  if (!message) return null;

  return (
    <div className="tone-noir">
      <div className="shell">
        <div className="relative flex h-9 items-center justify-center overflow-hidden">
          {/* aria-live so a screen reader is told when the line changes,
              polite so it waits for a pause rather than interrupting. */}
          <p
            aria-live="polite"
            className="eyebrow surface-accent flex items-center justify-center px-6 text-center text-[0.8125rem] sm:text-[0.8125rem]"
            style={{
              opacity: shown ? 1 : 0,
              transition: `opacity ${FADE_MS}ms var(--ease-luxe)`,
            }}
          >
            {message}
          </p>
        </div>
      </div>
    </div>
  );
}
