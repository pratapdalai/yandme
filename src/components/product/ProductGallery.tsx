'use client';

import Image from 'next/image';
import { useCallback, useEffect, useRef, useState } from 'react';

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
            <div key={image.src} className="media relative h-full w-full">
              <Image
                src={image.src}
                alt={image.alt}
                fill
                fetchPriority={index === 0 ? 'high' : undefined}
                loading={index === 0 ? 'eager' : 'lazy'}
                sizes="(min-width: 1024px) 46vw, 100vw"
                className="object-cover"
              />
            </div>
          ))}
        </div>

        {/* Dots, inside the image on a phone.
 
            They were below it, which cost a row of vertical space and,
            worse, read as a separate control rather than as part of the
            photograph you are swiping. Overlaid, the image can run to
            both edges with nothing underneath it to interrupt.
 
            A gradient carries them: a 3px rule has to sit on top of
            whatever the photograph happens to be at that point, and
            without the scrim an ivory hem or a pale wall would swallow
            it. The buttons stay a full 44px - a 3px tap target is a
            target nobody hits - so the row is taller than it looks. */}
        {images.length > 1 && (
          <>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-noir/45 to-transparent lg:hidden"
            />
            <div className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 lg:hidden">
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
    </div>
  );
}
