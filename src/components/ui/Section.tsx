import type { ElementType, ReactNode } from 'react';

/* ==================================================================
 *  Section
 *  ------------------------------------------------------------------
 *  Declares which surface a band of the page sits on. Everything
 *  inside then reads its background, body colour, muted colour,
 *  hairline and accent from CSS variables rather than naming them.
 *
 *  This is the rule that keeps gold off ivory. Gold is legible on
 *  emerald (8.32:1) and illegible on ivory (1.5:1), so a component
 *  that hard-codes `text-gold` is correct in one band and broken in
 *  the other. Reading `--surface-accent` instead means the same card,
 *  heading or link is right in both, and a new page only has to pick
 *  a tone.
 *
 *  Tones:
 *    dark   emerald-night - heroes, lookbook, collection headers
 *    noir   deep emerald  - announcement bar, footer
 *    light  ivory         - reading, forms, grids, checkout
 * ================================================================== */

export type Tone = 'dark' | 'noir' | 'light';

type SectionProps = {
  children: ReactNode;
  tone?: Tone;
  /** Defaults to `section`; pass `div` for a wrapper inside one. */
  as?: ElementType;
  className?: string;
  id?: string;
};

const TONE_CLASS: Record<Tone, string> = {
  dark: 'tone-dark',
  noir: 'tone-noir',
  light: 'tone-light',
};

export function Section({
  children,
  tone = 'light',
  as: Tag = 'section',
  className = '',
  id,
}: SectionProps) {
  return (
    <Tag id={id} className={`${TONE_CLASS[tone]} ${className}`.trim()}>
      {children}
    </Tag>
  );
}
