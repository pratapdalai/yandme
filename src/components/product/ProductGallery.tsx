'use client';

import Image from 'next/image';
import { useCallback, useEffect, useRef, useState } from 'react';

import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CloseIcon,
} from '@/components/ui/Icons';
import { useFocusTrap } from '@/lib/use-focus-trap';
import { useOverlay } from '@/lib/use-overlay';

type ProductImage = { src: string; alt: string };

/**
 * One scroller drives both layouts: swipe on a phone, thumbnails on a
 * desktop. Keeping a single set of <Image> elements means the browser
 * never downloads a second, hidden copy of the photography.
 */
export function ProductGallery({
  images,
  productName,
}: {
  images: ProductImage[];
  productName: string;
}) {
  const railRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [zoomed, setZoomed] = useState<number | null>(null);

  const onScroll = useCallback(() => {
    const rail = railRef.current;
    if (!rail || rail.clientWidth === 0) return;
    const index = Math.round(rail.scrollLeft / rail.clientWidth);
    setActive(Math.max(0, Math.min(images.length - 1, index)));
  }, [images.length]);

  useEffect(() => {
    const rail = railRef.current;
    if (!rail) return;
    rail.addEventListener('scroll', onScroll, { passive: true });
    return () => rail.removeEventListener('scroll', onScroll);
  }, [onScroll]);

  const goTo = (index: number) => {
    const rail = railRef.current;
    if (!rail) return;
    rail.scrollTo({ left: index * rail.clientWidth, behavior: 'smooth' });
    setActive(index);
  };

  return (
    <div className="lg:flex lg:gap-4">
      {/* Thumbnails - desktop only */}
      {images.length > 1 && (
        <div
          className="hidden shrink-0 flex-col gap-3 lg:flex"
          role="group"
          aria-label={`${productName} images`}
        >
          {images.map((image, index) => (
            <button
              key={image.src}
              type="button"
              onClick={() => goTo(index)}
              aria-label={`Show image ${index + 1} of ${images.length}`}
              aria-current={index === active ? 'true' : undefined}
              className={`media relative h-[5.5rem] w-[4.25rem] transition-opacity duration-500 ${
                index === active
                  ? 'opacity-100 ring-1 ring-ink ring-offset-2 ring-offset-porcelain'
                  : 'opacity-55 hover:opacity-100'
              }`}
            >
              <Image
                src={image.src}
                alt=""
                fill
                sizes="68px"
                className="object-cover"
              />
            </button>
          ))}
        </div>
      )}

      {/* Main scroller */}
      <div className="bleed-phone relative min-w-0 flex-1">
        <div
          ref={railRef}
          className="rail rail-flush aspect-[3/4] w-full"
          tabIndex={0}
          role="region"
          aria-label={`${productName} photographs`}
        >
          {images.map((image, index) => (
            /* A button, so the photograph opens from the keyboard as
               well as the cursor. A browser does not fire a click at
               the end of a scroll gesture, so swiping through the rail
               on a phone does not open anything. */
            <button
              key={image.src}
              type="button"
              onClick={() => setZoomed(index)}
              aria-label={`View ${productName}, image ${index + 1} of ${
                images.length
              }, larger`}
              className="media relative h-full w-full cursor-zoom-in"
            >
              <Image
                src={image.src}
                alt={image.alt}
                fill
                fetchPriority={index === 0 ? 'high' : undefined}
                loading={index === 0 ? 'eager' : 'lazy'}
                sizes="(min-width: 1024px) 46vw, 100vw"
                className="object-cover"
              />
            </button>
          ))}
        </div>

        {/* Dots, inside the image on a phone.

            They were below it, which cost a row of vertical space and,
            worse, read as a separate control rather than as part of the
            photograph you are swiping. Overlaid, the image can run to
            both edges with nothing underneath it to interrupt.

            Held 16px clear of the bottom edge rather than sitting on
            it: flush, the row shared an edge with the sticky order bar
            below and the two read as one strip of furniture.

            A gradient carries them: a 3px rule has to sit on top of
            whatever the photograph happens to be at that point, and
            without the scrim an ivory hem or a pale wall would swallow
            it. The buttons stay a full 44px - a 3px tap target is a
            target nobody hits - so the row is taller than it looks. */}
        {images.length > 1 && (
          <>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-noir/45 to-transparent lg:hidden"
            />
            <div className="absolute inset-x-0 bottom-4 flex items-center justify-center gap-1 lg:hidden">
              {images.map((image, index) => (
                <button
                  key={image.src}
                  type="button"
                  onClick={() => goTo(index)}
                  aria-label={`Show image ${index + 1} of ${images.length}`}
                  aria-current={index === active ? 'true' : undefined}
                  className="inline-flex min-h-11 min-w-11 items-center justify-center"
                >
                  <span
                    className={`block h-[3px] w-6 transition-colors duration-500 ${
                      index === active ? 'bg-porcelain' : 'bg-porcelain/40'
                    }`}
                  />
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      {zoomed !== null && (
        <Lightbox
          images={images}
          index={zoomed}
          productName={productName}
          onIndexChange={(next) => {
            setZoomed(next);
            /* Keep the rail behind in step, so closing the lightbox
             * leaves the page showing the photograph just looked at
             * rather than the one it was opened from. */
            goTo(next);
          }}
          onClose={() => setZoomed(null)}
        />
      )}
    </div>
  );
}

/* ==================================================================
 *  Lightbox
 *  ------------------------------------------------------------------
 *  The photograph, as large as the screen allows.
 *
 *  object-contain, not cover: this is the one place on the site where
 *  the whole garment should be visible, and a crop here would defeat
 *  the reason for opening it.
 *
 *  Left and right arrows step, Escape closes, Tab stays inside, and
 *  focus goes back to the image that was clicked. The page behind is
 *  locked through the same counter every other overlay uses.
 * ================================================================== */

function Lightbox({
  images,
  index,
  productName,
  onIndexChange,
  onClose,
}: {
  images: ProductImage[];
  index: number;
  productName: string;
  onIndexChange: (next: number) => void;
  onClose: () => void;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const previouslyFocused = useRef<HTMLElement | null>(null);

  useOverlay(true);
  useFocusTrap(true, panelRef);

  const image = images[index];
  const many = images.length > 1;

  /* A ref, so the key handler is registered once and still steps from
   * the current index. With `index` in the dependency list the
   * listener is torn down and rebuilt on every arrow press, which
   * works but drops any keypress that lands in between. */
  const step = useRef<(delta: number) => void>(() => {});
  step.current = (delta: number) => {
    if (!many) return;
    onIndexChange((index + delta + images.length) % images.length);
  };

  useEffect(() => {
    previouslyFocused.current = document.activeElement as HTMLElement | null;
    closeRef.current?.focus({ preventScroll: true });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        step.current(1);
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        step.current(-1);
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      const prior = previouslyFocused.current;
      if (prior?.isConnected) prior.focus({ preventScroll: true });
    };
  }, [onClose]);

  if (!image) return null;

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-modal="true"
      aria-label={`${productName}, image ${index + 1} of ${images.length}`}
      className="fade-in safe-panel fixed inset-0 z-[70] flex flex-col bg-noir/97 text-porcelain backdrop-blur-sm"
    >
      <div className="flex items-center justify-between px-5 py-4">
        <p className="eyebrow text-porcelain/70">
          {productName}
          {many ? ` · ${index + 1} of ${images.length}` : ''}
        </p>
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="tap -mr-2 inline-flex items-center justify-center"
        >
          <CloseIcon className="h-5 w-5" />
        </button>
      </div>

      <div className="relative min-h-0 flex-1 px-4 pb-4">
        <Image
          key={image.src}
          src={image.src}
          alt={image.alt}
          fill
          sizes="100vw"
          className="fade-in object-contain"
        />
      </div>

      {many && (
        <div className="flex items-center justify-center gap-4 px-5 pb-6">
          <button
            type="button"
            onClick={() => step.current(-1)}
            aria-label="Previous image"
            className="tap inline-flex items-center justify-center border border-porcelain/30 transition-colors duration-500 hover:bg-porcelain hover:text-ink"
          >
            <ArrowLeftIcon className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => step.current(1)}
            aria-label="Next image"
            className="tap inline-flex items-center justify-center border border-porcelain/30 transition-colors duration-500 hover:bg-porcelain hover:text-ink"
          >
            <ArrowRightIcon className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
