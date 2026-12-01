/* ==================================================================
 *  Seal
 *  ------------------------------------------------------------------
 *  A wax-stamp roundel: gold type running round a circular path with
 *  a small diamond at the centre, turning once every 18 seconds.
 *
 *  Pure SVG and CSS, no JavaScript - it is decoration, and decoration
 *  should not cost a client bundle. The whole thing is aria-hidden:
 *  text on a path is read as a meaningless character run by screen
 *  readers, and the words are repeated in the page copy anyway.
 *
 *  The rotation is stopped by the prefers-reduced-motion block in
 *  globals.css.
 * ================================================================== */

type SealProps = {
  /** Ends with a separator so the loop reads continuously. */
  text: string;
  /** Rendered size in pixels. */
  size?: number;
  className?: string;
};

export function Seal({ text, size = 92, className = '' }: SealProps) {
  // One path per instance, or two seals on a page would share an id
  // and the second would render on top of the first.
  const pathId = `seal-${text.replace(/[^a-z0-9]+/gi, '').slice(0, 24).toLowerCase()}-${text.length}`;

  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className={className}
    >
      <defs>
        {/* Starts at the top and runs clockwise. */}
        <path
          id={pathId}
          fill="none"
          d="M 50 50 m -39 0 a 39 39 0 1 1 78 0 a 39 39 0 1 1 -78 0"
        />
      </defs>

      <g className="seal-spin">
        <circle
          cx="50"
          cy="50"
          r="47"
          fill="none"
          stroke="var(--color-gold)"
          strokeWidth="0.75"
        />
        <circle
          cx="50"
          cy="50"
          r="31"
          fill="none"
          stroke="var(--color-gold)"
          strokeWidth="0.5"
          opacity="0.55"
        />
        <text
          fill="var(--color-gold)"
          fontSize="7.4"
          letterSpacing="1.5"
          style={{ fontFamily: 'var(--font-sans)', textTransform: 'uppercase' }}
        >
          <textPath href={`#${pathId}`} startOffset="0%">
            {text}
          </textPath>
        </text>
      </g>

      {/* Centre mark stays still - a spinning diamond reads as a glitch. */}
      <rect
        x="46.5"
        y="46.5"
        width="7"
        height="7"
        transform="rotate(45 50 50)"
        fill="var(--color-gold)"
      />
    </svg>
  );
}
