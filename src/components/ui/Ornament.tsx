/* ==================================================================
 *  Ornaments: DiamondDivider and TempleBorder
 *  ------------------------------------------------------------------
 *  Both are decoration and both are aria-hidden. Neither costs a
 *  client bundle: the divider is two rules and a rotated square, the
 *  border is one SVG pattern tiled by the browser.
 * ================================================================== */

export function DiamondDivider({ className = '' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`flex items-center gap-3 ${className}`.trim()}
    >
      <span className="block h-px w-[30px] bg-current opacity-40" />
      <span className="block h-[7px] w-[7px] rotate-45 bg-current" />
      <span className="block h-px w-[30px] bg-current opacity-40" />
    </div>
  );
}

/* ------------------------------------------------------------------
 *  TempleBorder
 *  ------------------------------------------------------------------
 *  A 14px strip of repeating gold triangles under a 2px rule, the
 *  shape you find along the pallu of a Kanchipuram sari.
 *
 *  Drawn as an SVG <pattern> rather than N triangle elements so the
 *  cost is constant whatever the width of the viewport. Reserved for
 *  the top of the footer and the newsletter band - used more often it
 *  stops reading as a border and starts reading as noise.
 * ------------------------------------------------------------------ */

export function TempleBorder({
  id = 'temple',
  flip = false,
  className = '',
}: {
  /* SVG pattern ids are document-scoped, so two strips on one page need
   * two ids or the second quietly paints with the first one's pattern.
   * Taken as a prop rather than a module counter: a counter would keep
   * climbing across requests in a long-lived server process, and would
   * not survive the component ever becoming client-rendered. */
  id?: string;
  /** Points the triangles downward, for a band that sits below. */
  flip?: boolean;
  className?: string;
}) {
  const patternId = `${id}-teeth`;

  return (
    <div
      aria-hidden="true"
      className={`h-[14px] w-full overflow-hidden ${flip ? 'rotate-180' : ''} ${className}`.trim()}
    >
      {/* No viewBox on purpose. With one, the 14x14 tile would be scaled
          to the full width of the viewport and you would get a single
          enormous triangle. Without one, a user unit is a pixel and the
          pattern tiles the way a border should. */}
      <svg width="100%" height="14" className="block h-[14px] w-full">
        <defs>
          <pattern
            id={patternId}
            width="14"
            height="14"
            patternUnits="userSpaceOnUse"
          >
            <rect x="0" y="0" width="14" height="2" fill="var(--color-gold)" />
            <path d="M 0 12 L 7 2 L 14 12 Z" fill="var(--color-gold)" />
          </pattern>
        </defs>
        <rect width="100%" height="14" fill={`url(#${patternId})`} />
      </svg>
    </div>
  );
}
