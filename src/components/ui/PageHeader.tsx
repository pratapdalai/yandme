import Link from 'next/link';
import type { ReactNode } from 'react';

import { Seal } from '@/components/ui/Seal';
import { Section, type Tone } from '@/components/ui/Section';

/* ==================================================================
 *  PageHeader
 *  ------------------------------------------------------------------
 *  The emerald band at the top of a page: breadcrumbs, an eyebrow, a
 *  serif title with one word in italic gold, and an optional note on
 *  the right (a piece count, a "last updated" date).
 *
 *  Dark by default, because that is what every page that uses it
 *  wants. Cart and checkout do not use it at all - long forms and
 *  money belong on ivory, where they are easiest to read.
 * ================================================================== */

type Crumb = { name: string; path: string };

export function PageHeader({
  eyebrow,
  title,
  accent,
  titleEnd,
  lede,
  crumbs,
  meta,
  seal,
  tone = 'dark',
  align = 'left',
  compact = false,
  children,
}: {
  eyebrow?: string;
  title: string;
  /** Rendered in italic accent colour after the title. */
  accent?: string;
  titleEnd?: string;
  lede?: string;
  crumbs?: Crumb[];
  /** Sits opposite the title: a date, a collection switcher. */
  meta?: ReactNode;
  /** Festive collections get a turning seal. */
  seal?: string;
  tone?: Tone;
  align?: 'left' | 'center';
  /** For listing pages, where the goods matter more than the headline. */
  compact?: boolean;
  /** A search field, filter chips - rendered under the title. */
  children?: ReactNode;
}) {
  const centred = align === 'center';

  return (
    <Section tone={tone} as="div" className="relative overflow-hidden">
      <div
        /* Compact is ~40% shorter than it was. On a 1366x768 laptop
           the first row of product images has to be at least half
           visible without scrolling, and a tall masthead is the only
           thing standing between the visitor and the goods. */
        className={
          compact
            ? 'shell pb-6 pt-5 lg:pb-7 lg:pt-7'
            : 'shell pb-12 pt-10 lg:pb-16 lg:pt-16'
        }
      >
        {crumbs && crumbs.length > 0 && (
          <nav aria-label="Breadcrumb" className={centred ? 'text-center' : ''}>
            <ol className="surface-muted flex flex-wrap items-center gap-2 text-[0.8125rem] uppercase tracking-[0.18em]">
              <li>
                <Link href="/" className="link-sweep">
                  Home
                </Link>
              </li>
              {crumbs.map((crumb, index) => (
                <li key={crumb.path} className="flex items-center gap-2">
                  <span aria-hidden="true" className="surface-accent">
                    /
                  </span>
                  {index === crumbs.length - 1 ? (
                    <span aria-current="page" className="surface-text">
                      {crumb.name}
                    </span>
                  ) : (
                    <Link href={crumb.path} className="link-sweep">
                      {crumb.name}
                    </Link>
                  )}
                </li>
              ))}
            </ol>
          </nav>
        )}

        <div
          className={`${crumbs ? 'mt-4' : ''} ${
            centred ? 'mx-auto max-w-2xl text-center' : ''
          } lg:flex lg:items-end lg:justify-between lg:gap-12`}
        >
          <div className={centred ? '' : 'max-w-2xl'}>
            {eyebrow && <p className="eyebrow surface-accent">{eyebrow}</p>}
            <h1
              className={`font-display display-lg ${eyebrow ? 'mt-3' : ''}`}
            >
              {title}
              {accent && (
                <>
                  {' '}
                  <em className="surface-accent italic">{accent}</em>
                </>
              )}
              {titleEnd ? ` ${titleEnd}` : ''}
            </h1>
            {lede && (
              <p
                className={`surface-muted mt-4 text-[0.9375rem] leading-relaxed ${
                  compact ? 'max-w-[60ch]' : 'max-w-xl'
                }`}
              >
                {lede}
              </p>
            )}
          </div>

          {meta && (
            <div className="mt-5 shrink-0 lg:mt-0 lg:pb-1">{meta}</div>
          )}
        </div>

        {children && <div className="mt-8">{children}</div>}
      </div>

      {/* Festive collections only - it is a flourish, and a flourish on
          every page is just furniture. */}
      {seal && (
        <div className="pointer-events-none absolute right-6 top-8 hidden lg:block">
          <Seal text={seal} size={104} />
        </div>
      )}
    </Section>
  );
}
