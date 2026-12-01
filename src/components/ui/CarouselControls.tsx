'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { ArrowLeftIcon, ArrowRightIcon } from '@/components/ui/Icons';

/* ==================================================================
 *  CarouselControls
 *  ------------------------------------------------------------------
 *  A "01 / 04" counter and a pair of arrows for a scroll-snap rail.
 *
 *  It drives the rail by id rather than owning it. The rail is a plain
 *  overflow-x list that already scrolls with a finger, a trackpad, the
 *  keyboard and a scrollbar; these controls are an addition to that,
 *  so if this component never hydrates the row still works.
 *
 *  The counter follows real scroll position rather than a click count,
 *  which means it stays honest when someone swipes past three cards at
 *  once or flings the rail to the end.
 * ================================================================== */

export function CarouselControls({
  railId,
  total,
}: {
  railId: string;
  /** Used only to size the counter's denominator. */
  total: number;
}) {
  const [index, setIndex] = useState(0);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);
  const railRef = useRef<HTMLElement | null>(null);

  const read = useCallback(() => {
    const rail = railRef.current;
    if (!rail) return;

    const first = rail.firstElementChild as HTMLElement | null;
    const step = first?.offsetWidth ?? 1;
    const max = rail.scrollWidth - rail.clientWidth;

    setIndex(Math.min(total - 1, Math.round(rail.scrollLeft / Math.max(step, 1))));
    setAtStart(rail.scrollLeft <= 2);
    // A couple of pixels of slack: sub-pixel layout means scrollLeft
    // often stops just short of the true maximum.
    setAtEnd(rail.scrollLeft >= max - 2);
  }, [total]);

  useEffect(() => {
    const rail = document.getElementById(railId);
    if (!rail) return;
    railRef.current = rail;

    read();
    rail.addEventListener('scroll', read, { passive: true });
    window.addEventListener('resize', read);
    return () => {
      rail.removeEventListener('scroll', read);
      window.removeEventListener('resize', read);
    };
  }, [railId, read]);

  const nudge = (direction: 1 | -1) => {
    const rail = railRef.current;
    if (!rail) return;
    const first = rail.firstElementChild as HTMLElement | null;
    const step = first?.offsetWidth ?? rail.clientWidth * 0.8;
    rail.scrollBy({ left: direction * (step + 16), behavior: 'smooth' });
  };

  const pad = (value: number) => String(value).padStart(2, '0');

  return (
    <div className="flex items-center gap-5">
      <p className="surface-muted text-[0.8125rem] tabular-nums" aria-hidden="true">
        {pad(index + 1)} <span className="opacity-50">/</span> {pad(total)}
      </p>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => nudge(-1)}
          disabled={atStart}
          aria-label="Previous pieces"
          aria-controls={railId}
          className="surface-line tap inline-flex items-center justify-center border transition-colors duration-300 hover:border-current hover:[color:var(--surface-accent)] disabled:opacity-30 disabled:hover:border-current disabled:hover:text-current"
        >
          <ArrowLeftIcon className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => nudge(1)}
          disabled={atEnd}
          aria-label="More pieces"
          aria-controls={railId}
          className="surface-line tap inline-flex items-center justify-center border transition-colors duration-300 hover:border-current hover:[color:var(--surface-accent)] disabled:opacity-30 disabled:hover:border-current disabled:hover:text-current"
        >
          <ArrowRightIcon className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
