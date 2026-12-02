'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';

import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CloseIcon,
} from '@/components/ui/Icons';
import { useOverlay } from '@/lib/use-overlay';
import { Reveal } from '@/components/ui/Reveal';
import type { Look } from '@/data/lookbook';

/* ------------------------------------------------------------------
 *  Row geometry
 *  ------------------------------------------------------------------
 *  Spans are computed from position rather than read off each plate.
 *
 *  Each Look used to declare its own `span`, which meant every row
 *  filled only if the authored values happened to add up to twelve.
 *  They did not: full, half, half, wide, third, third, third, full,
 *  half, half gives 12 | 6+6 | 8+4 | 4+4 | 12 | 6+6, and that fourth
 *  row is eight twelfths wide with a hole where the rest should be.
 *
 *  A fixed cycle cannot do that. Four rows, eight plates:
 *
 *      wide + narrow        8 + 4
 *      three narrow         4 + 4 + 4
 *      narrow + wide        4 + 8
 *      one full plate       12
 *
 *  The cycle gives the page its rhythm; the tail fix below is what
 *  makes it safe for any number of plates.
 * ------------------------------------------------------------------ */

const PATTERN = [8, 4, 4, 4, 4, 4, 8, 12] as const;

/** A span in twelfths per plate, with no row left part-empty. */
export function plateSpans(count: number): number[] {
  const spans: number[] = [];
  for (let i = 0; i < count; i += 1) {
    spans.push(PATTERN[i % PATTERN.length]!);
  }

  /* Walk the spans the way the grid will, tracking where the last row
   * starts: a plate wider than the space left wraps, which is the
   * behaviour being mirrored here rather than guessed at. */
  let remaining = 12;
  let rowStart = 0;
  for (let i = 0; i < spans.length; i += 1) {
    if (spans[i]! > remaining) {
      rowStart = i;
      remaining = 12;
    }
    remaining -= spans[i]!;
    if (remaining === 0) {
      rowStart = i + 1;
      remaining = 12;
    }
  }

  /* A short final row stretches to fill, which is the one thing the
   * cycle alone cannot promise - 11 plates would otherwise end on a
   * single narrow plate with two thirds of the row empty. */
  if (remaining > 0 && remaining < 12) {
    const inRow = spans.length - rowStart;
    const each = Math.floor(12 / inRow);
    for (let i = rowStart; i < spans.length; i += 1) spans[i] = each;
    spans[rowStart] = each + (12 - each * inRow);
  }

  return spans;
}

/* Twelfths to classes. sm is a two-column grid, so anything half the
 * width or more takes both columns there. */
const SPAN_CLASS: Record<number, string> = {
  12: 'sm:col-span-2 lg:col-span-12',
  8: 'sm:col-span-2 lg:col-span-8',
  6: 'sm:col-span-1 lg:col-span-6',
  4: 'sm:col-span-1 lg:col-span-4',
  3: 'sm:col-span-1 lg:col-span-3',
};

const SPAN_SIZES: Record<number, string> = {
  12: '100vw',
  8: '(min-width: 1024px) 66vw, 100vw',
  6: '(min-width: 1024px) 50vw, (min-width: 640px) 50vw, 100vw',
  4: '(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw',
  3: '(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw',
};

export function LookbookGrid({ looks }: { looks: Look[] }) {
  /* One span per plate, computed from position. See plateSpans. */
  const spans = plateSpans(looks.length);

  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const lastFocused = useRef<HTMLElement | null>(null);

  const close = useCallback(() => setOpenIndex(null), []);

  const step = useCallback(
    (delta: number) => {
      setOpenIndex((current) => {
        if (current === null) return current;
        return (current + delta + looks.length) % looks.length;
      });
    },
    [looks.length],
  );

  /* The page behind must not scroll while this is over it. Counted,
   * so overlapping overlays release the lock only when the last one
   * closes - see use-overlay. */
  useOverlay(openIndex !== null);

  useEffect(() => {
    if (openIndex === null) return;

    lastFocused.current = document.activeElement as HTMLElement | null;
    closeRef.current?.focus({ preventScroll: true });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
      if (event.key === 'ArrowRight') step(1);
      if (event.key === 'ArrowLeft') step(-1);
    };
    document.addEventListener('keydown', onKeyDown);

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      lastFocused.current?.focus?.();
    };
  }, [openIndex, close, step]);

  const open = openIndex === null ? null : looks[openIndex];

  return (
    <>
      <ul className="grid grid-cols-1 gap-x-4 gap-y-12 sm:grid-cols-2 lg:grid-cols-12 lg:gap-x-6 lg:gap-y-20">
        {looks.map((look, index) => (
          <Reveal
            as="li"
            key={look.id}
            delay={(index % 3) * 80}
            className={SPAN_CLASS[spans[index]!]}
          >
            <figure>
              <button
                type="button"
                onClick={() => setOpenIndex(index)}
                className="media media-zoom group block w-full"
                aria-label={`Open plate ${look.id}, ${look.title}`}
              >
                <Image
                  src={look.src}
                  alt={look.alt}
                  width={look.width}
                  height={look.height}
                  sizes={SPAN_SIZES[spans[index]!]}
                  loading="lazy"
                  className="h-auto w-full object-cover"
                />
              </button>

              <figcaption className="mt-4 flex items-start justify-between gap-6">
                <div className="max-w-md">
                  <h2 className="font-display text-[1.125rem]">{look.title}</h2>
                  <p className="mt-1 text-[0.8125rem] leading-relaxed text-stone">
                    {look.caption}
                  </p>
                  {look.productSlug && (
                    <Link
                      href={`/product/${look.productSlug}`}
                      className="eyebrow link-sweep mt-3 inline-block text-[0.8125rem] text-sienna"
                    >
                      Shop this look
                    </Link>
                  )}
                </div>
                <span className="eyebrow shrink-0 text-[0.8125rem] text-stone">
                  {look.id}
                </span>
              </figcaption>
            </figure>
          </Reveal>
        ))}
      </ul>

      {/* Lightbox */}
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${open.title}, plate ${open.id}`}
          className="fade-in safe-panel fixed inset-0 z-50 flex flex-col bg-noir/97 text-porcelain backdrop-blur-sm"
        >
          <div className="flex items-center justify-between px-5 py-4">
            <p className="eyebrow text-porcelain/70">
              Plate {open.id} &middot; {open.title}
            </p>
            <button
              ref={closeRef}
              type="button"
              onClick={close}
              className="-mr-2 inline-flex h-11 w-11 items-center justify-center"
              aria-label="Close"
            >
              <CloseIcon className="h-5 w-5" />
            </button>
          </div>

          <div className="relative flex min-h-0 flex-1 items-center justify-center px-4 pb-4">
            <Image
              key={open.src}
              src={open.src}
              alt={open.alt}
              width={open.width}
              height={open.height}
              sizes="100vw"
              className="fade-in max-h-full w-auto object-contain"
            />
          </div>

          <div className="flex items-center justify-between gap-4 px-5 pb-6">
            <button
              type="button"
              onClick={() => step(-1)}
              className="inline-flex h-11 w-11 items-center justify-center border border-porcelain/30 transition-colors duration-500 hover:bg-porcelain hover:text-ink"
              aria-label="Previous plate"
            >
              <ArrowLeftIcon className="h-4 w-4" />
            </button>

            <p className="max-w-md flex-1 text-center text-[0.8125rem] text-porcelain/75">
              {open.caption}
            </p>

            <button
              type="button"
              onClick={() => step(1)}
              className="inline-flex h-11 w-11 items-center justify-center border border-porcelain/30 transition-colors duration-500 hover:bg-porcelain hover:text-ink"
              aria-label="Next plate"
            >
              <ArrowRightIcon className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
