/* ==================================================================
 *  MarqueeBand
 *  ------------------------------------------------------------------
 *  A band of phrases scrolling sideways for ever, separated by small
 *  rotated squares.
 *
 *  CSS only. The track is rendered twice and translated by exactly
 *  -100% of its own width, so the second copy is sitting where the
 *  first started at the moment the loop restarts and the seam is
 *  invisible. The duplicate is aria-hidden - a screen reader should
 *  hear the list once.
 *
 *  Pauses on hover, and stops entirely under prefers-reduced-motion.
 * ================================================================== */

type MarqueeBandProps = {
  items: readonly string[];
  /** gold = gold face with emerald type; ivory = emerald with gold type. */
  variant?: 'gold' | 'ivory';
  className?: string;
};

function Track({
  items,
  duplicate = false,
}: {
  items: readonly string[];
  duplicate?: boolean;
}) {
  return (
    <div className="marquee-track" aria-hidden={duplicate || undefined}>
      {items.map((item) => (
        <span
          key={item}
          className="font-display flex items-center gap-[3.5rem] whitespace-nowrap text-[1.25rem]"
        >
          {item}
          <span aria-hidden="true" className="text-[0.8125rem] opacity-70">
            &#9671;
          </span>
        </span>
      ))}
    </div>
  );
}

export function MarqueeBand({
  items,
  variant = 'gold',
  className = '',
}: MarqueeBandProps) {
  const face =
    variant === 'gold'
      ? 'bg-gold text-emerald-deep'
      : 'bg-emerald-night text-gold border-y border-emerald-line';

  return (
    <div className={`marquee ${face} py-3 ${className}`.trim()}>
      <Track items={items} />
      <Track items={items} duplicate />
    </div>
  );
}
