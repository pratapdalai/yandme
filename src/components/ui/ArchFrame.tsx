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
  /** An explicit height, which wins over `ratio`.
   *
   * A ratio alone derives height from width, so a wide column makes a
   * very tall arch - fine for a grid tile, wrong for a hero, where it
   * pushed everything below it off a laptop screen. Pass a height to
   * cap it. */
  height?: string;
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
  height,
  sizes,
  priority = false,
  lift = false,
  className = '',
  children,
}: ArchFrameProps) {
  /* With a height, the FRAME takes the ratio and its width follows
   * from that height - so the arch stays portrait instead of spreading
   * into a squat dome on a wide column. Without one, the old behaviour:
   * width fills the column and height follows. */
  const frameStyle = height
    ? { height, aspectRatio: ratio, width: 'auto' as const }
    : undefined;

  return (
    <div
      className={`arch-frame ${lift ? 'arch-lift' : ''} ${className}`.trim()}
      style={frameStyle}
    >
      <div
        className="arch-media"
        style={height ? { height: '100%' } : { aspectRatio: ratio }}
      >
        <Image
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          /* `priority` is deprecated in Next 16. It used to imply
           * eager loading, which is why only fetchPriority was set
           * here; now both are said outright. */
          loading={priority ? 'eager' : 'lazy'}
          {...(priority ? { fetchPriority: 'high' as const } : {})}
          className="object-cover"
        />
        {children}
      </div>
    </div>
  );
}
