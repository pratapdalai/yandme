import type { ReactNode } from 'react';

import { Reveal } from '@/components/ui/Reveal';

/* ==================================================================
 *  EditorialHeading
 *  ------------------------------------------------------------------
 *  An eyebrow, a serif title with one word set in italic accent, and
 *  an optional standfirst.
 *
 *  The accent word is passed separately rather than as markup inside
 *  the title so the heading stays a plain string for screen readers
 *  and for anything that reads `title` as data. The colour comes from
 *  --surface-accent, which is gold on dark bands and sienna on light
 *  ones - see components/ui/Section.tsx.
 * ================================================================== */

type EditorialHeadingProps = {
  /** Small caps label above the title. */
  eyebrow?: string;
  /** Short 22px rules either side of the eyebrow. */
  eyebrowRules?: boolean;
  /** Text before the italic accent word. */
  title: string;
  /** Rendered in italic accent colour, mid-sentence. */
  accent?: string;
  /** Text after the accent word. */
  titleEnd?: string;
  lede?: string;
  as?: 'h1' | 'h2' | 'h3';
  size?: 'xl' | 'lg' | 'md';
  align?: 'left' | 'center';
  /** Rendered at the end of the row on desktop (counter, arrows, link). */
  action?: ReactNode;
  className?: string;
};

const SIZE: Record<'xl' | 'lg' | 'md', string> = {
  xl: 'display-xl',
  lg: 'display-lg',
  md: 'display-md',
};

export function EditorialHeading({
  eyebrow,
  eyebrowRules = false,
  title,
  accent,
  titleEnd,
  lede,
  as: Tag = 'h2',
  size = 'md',
  align = 'left',
  action,
  className = '',
}: EditorialHeadingProps) {
  const centred = align === 'center';

  return (
    <Reveal
      className={`flex flex-col gap-6 ${
        centred
          ? 'items-center text-center'
          : 'md:flex-row md:items-end md:justify-between'
      } ${className}`.trim()}
    >
      <div className="max-w-2xl">
        {eyebrow && (
          <p
            className={`eyebrow surface-accent flex items-center gap-3 ${
              centred ? 'justify-center' : ''
            }`}
          >
            {eyebrowRules && (
              <span
                aria-hidden="true"
                className="block h-px w-[22px] bg-current opacity-60"
              />
            )}
            {eyebrow}
            {eyebrowRules && (
              <span
                aria-hidden="true"
                className="block h-px w-[22px] bg-current opacity-60"
              />
            )}
          </p>
        )}

        <Tag className={`font-display ${SIZE[size]} ${eyebrow ? 'mt-4' : ''}`}>
          {title}
          {accent && (
            <>
              {' '}
              <em className="surface-accent italic">{accent}</em>
            </>
          )}
          {titleEnd ? ` ${titleEnd}` : ''}
        </Tag>

        {lede && (
          <p className="surface-muted mt-4 max-w-xl text-[0.9375rem] leading-relaxed">
            {lede}
          </p>
        )}
      </div>

      {action && <div className="shrink-0">{action}</div>}
    </Reveal>
  );
}
