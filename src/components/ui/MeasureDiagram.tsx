/* ==================================================================
 *  MeasureDiagram
 *  ------------------------------------------------------------------
 *  Where the three measurements are taken, drawn rather than described.
 *
 *  Written by hand as one path per form: a torso outline, three tape
 *  lines across it, and the numbers 01-03 that match the list beside
 *  it. No illustration library and no traced photograph - a few bezier
 *  curves at 1px is both the whole requirement and the only thing that
 *  sits comfortably next to Cormorant.
 *
 *  Deliberately NOT anatomical. It is a dress form: shoulders, a waist,
 *  a hip line and nothing below mid-thigh. A figure drawn with more
 *  detail starts implying a body type, which is the opposite of what a
 *  size guide is for.
 *
 *  Decorative in the accessibility sense - every number here is also in
 *  the numbered list next to it, so the drawing is aria-hidden rather
 *  than carrying a long description nobody needs twice.
 * ================================================================== */

export function MeasureDiagram({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 240 320"
      className={className}
      role="presentation"
      aria-hidden="true"
      fill="none"
    >
      {/* The form. One continuous outline, mirrored by hand rather than
          by transform, so the curves can differ slightly - a perfectly
          symmetrical figure reads as a machine drawing. */}
      <path
        d="M120 18
           C 104 18, 96 24, 94 34
           C 92 44, 84 50, 72 56
           C 58 63, 50 74, 48 92
           C 46 110, 52 126, 58 140
           C 64 154, 66 166, 64 180
           C 62 196, 66 210, 74 222
           C 82 234, 86 250, 88 268
           L 90 302"
        stroke="var(--color-ink)"
        strokeWidth="1"
        strokeLinecap="round"
      />
      <path
        d="M120 18
           C 136 18, 144 24, 146 34
           C 148 44, 156 50, 168 56
           C 182 63, 190 74, 192 92
           C 194 110, 188 126, 182 140
           C 176 154, 174 166, 176 180
           C 178 196, 174 210, 166 222
           C 158 234, 154 250, 152 268
           L 150 302"
        stroke="var(--color-ink)"
        strokeWidth="1"
        strokeLinecap="round"
      />
      {/* Neckline, so the top does not read as an open tube. */}
      <path
        d="M94 34 C 104 42, 136 42, 146 34"
        stroke="var(--color-ink)"
        strokeWidth="1"
        strokeLinecap="round"
      />

      {/* --- 01 Bust ------------------------------------------------
          Gold, dashed, and drawn a little past the outline on each
          side: a tape goes around, so it should not look as though it
          stops where the drawing does. */}
      <path
        d="M40 104 C 70 112, 170 112, 200 104"
        stroke="var(--color-sienna)"
        strokeWidth="1"
        strokeDasharray="3 3"
      />
      <circle cx="40" cy="104" r="2" fill="var(--color-sienna)" />
      <circle cx="200" cy="104" r="2" fill="var(--color-sienna)" />
      <text
        x="212"
        y="101"
        fill="var(--color-sienna)"
        fontSize="11"
        letterSpacing="1"
      >
        01
      </text>

      {/* --- 02 Waist ---------------------------------------------- */}
      <path
        d="M52 172 C 78 178, 162 178, 188 172"
        stroke="var(--color-sienna)"
        strokeWidth="1"
        strokeDasharray="3 3"
      />
      <circle cx="52" cy="172" r="2" fill="var(--color-sienna)" />
      <circle cx="188" cy="172" r="2" fill="var(--color-sienna)" />
      <text
        x="200"
        y="169"
        fill="var(--color-sienna)"
        fontSize="11"
        letterSpacing="1"
      >
        02
      </text>

      {/* --- 03 Hip ------------------------------------------------- */}
      <path
        d="M44 228 C 74 236, 166 236, 196 228"
        stroke="var(--color-sienna)"
        strokeWidth="1"
        strokeDasharray="3 3"
      />
      <circle cx="44" cy="228" r="2" fill="var(--color-sienna)" />
      <circle cx="196" cy="228" r="2" fill="var(--color-sienna)" />
      <text
        x="208"
        y="225"
        fill="var(--color-sienna)"
        fontSize="11"
        letterSpacing="1"
      >
        03
      </text>
    </svg>
  );
}
