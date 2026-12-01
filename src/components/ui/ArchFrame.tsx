import Image from 'next/image';
import type { ReactNode } from 'react';

/* ==================================================================
 *  ArchFrame
 *  ------------------------------------------------------------------
 *  An image under a temple arch, inside a double gold rule: a 1px
 *  outer line, a 7px gap, then a 0.5px inner line on the media itself.
 *  The two rules and the radius live in globals.css (.arch-frame /
 *  .arch-media) so the shape is one definition rather than a class
 *  list repeated on every tile.
 * ================================================================== */

type ArchFrameProps = {
  src: string;
  alt: string;
  /** Aspect ratio of the media inside the frame. */
  ratio?: string;
  sizes: string;
  /** Hero images only - everything else should stay lazy. */
  priority?: boolean;
  /** Rises 5px when an ancestor `.group` is hovered. */
  lift?: boolean;
  className?: string;
  /** Overlaid on the media: a seal, a look number, a quick-add bar. */
  children?: ReactNode;
};

export function ArchFrame({
  src,
  alt,
  ratio = '3 / 4',
  sizes,
  priority = false,
  lift = false,
  className = '',
  children,
}: ArchFrameProps) {
  return (
    <div className={`arch-frame ${lift ? 'arch-lift' : ''} ${className}`.trim()}>
      <div className="arch-media" style={{ aspectRatio: ratio }}>
        <Image
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          priority={priority}
          // Loading eagerly is implied by priority; saying both is a
          // Next warning, so only set it when the image is lazy.
          {...(priority ? { fetchPriority: 'high' as const } : {})}
          className="object-cover"
        />
        {children}
      </div>
    </div>
  );
}
