import Link from 'next/link';
import type { ReactNode } from 'react';

import { Section, type Tone } from '@/components/ui/Section';

/* ==================================================================
 *  PageHeader
 *  ------------------------------------------------------------------
 *  The emerald band at the top of a page: breadcrumbs, an eyebrow, a
 *  serif title with one word in italic gold, and an optional note on
 *  the right (a piece count, a "last updated" date).
 *
 *  Dark by default, because that is what every page that uses it
 *  wants. Every inner page is `compact`: one height, one padding,
 *  one breadcrumb position, so moving between them does not change
 *  the shape of the page. The tall variant is what shop used to get
 *  before the first row of product images mattered more.
 *
 *  Cart, Saved and Checkout all use it now and keep ivory bodies -
 *  long forms and money are still easiest to read on paper.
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
  updated,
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
  /**
   * "Last updated November 2025" and the like.
   *
   * Its own prop rather than `meta`, which sits opposite the title
   * and is unstyled - a date passed there inherited porcelain at
   * body size and came out as a line of large bright text competing
   * with the heading. This renders under the description as a small
   * muted label, which is what a date that far down the hierarchy
   * should look like.
   */
  updated?: string;
  tone?: Tone;
  align?: 'left' | 'center';
  /** For listing pages, where the goods matter more than the headline. */
  compact?: boolean;
  /** A search field, filter chips - rendered under the title. */
  children?: ReactNode;
}) {
  const centred = align === 'center';

  /* An eyebrow that repeats the breadcrumb it sits under is the same
   * word printed twice, four pixels apart - "HOME / CONTACT" above
   * "CONTACT". Four pages did it: contact, checkout, search and
   * about.
   *
   * Suppressed here rather than fixed at each call site, so the next
   * page to pass a matching pair cannot reintroduce it. Exact match
   * only: "Your list" over "Saved" says two different things and
   * both are worth having. */
  const lastCrumb = crumbs?.[crumbs.length - 1]?.name ?? null;
  const eyebrowRepeatsCrumb =
    !!eyebrow &&
    !!lastCrumb &&
    eyebrow.trim().toLowerCase() === lastCrumb.trim().toLowerCase();
  const showEyebrow = !!eyebrow && !eyebrowRepeatsCrumb;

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
            {showEyebrow && <p className="eyebrow surface-accent">{eyebrow}</p>}
            <h1
              className={`font-display display-lg ${showEyebrow ? 'mt-3' : ''}`}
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
            {updated && (
              <p className="eyebrow surface-muted mt-4 opacity-80">
                {updated}
              </p>
            )}
          </div>

          {meta && (
            <div className="mt-5 shrink-0 lg:mt-0 lg:pb-1">{meta}</div>
          )}
        </div>

        {children && <div className="mt-8">{children}</div>}
      </div>

        {/* Decoration for the empty right-hand side on desktop.

            Every inner-page masthead had a wide hole to the right of
            the title, because the titles are short and the band is
            full width. This is the same arch the product imagery
            sits in - 1px gold, radius 999px at the top - drawn empty
            and faint, with the diamond the ornaments use.

            Hidden below 900px, where there is no spare width, and
            suppressed when a `meta` slot is present, since that
            already occupies the right-hand side - the collection
            arches are `meta`, and the outline was drawn straight
            through them. One flourish per corner.

            Three things were wrong with it, and all three come from
            the same place: it was positioned against the SECTION
            rather than against the page's content column, and at a
            fixed 150px rather than at the height of the band it sits
            in.

              - `right-10` is 40px from the viewport edge. The shell's
                gutter is 56px from 1024px up and 72px from 1536px, so
                the arch hung 16px past the right-hand edge of the
                content - the one line on the page that is supposed to
                be straight.
              - 150px is taller than a compact band (the Section is
                overflow-hidden), so on Bag and Checkout the rounded
                top and the bottom were both cut off and what was left
                was its two straight sides: the "two stray vertical
                lines".
              - 0.18 opacity on emerald is 2% of contrast. It read as
                a smudge rather than as a drawn thing.

            So: an inset wrapper carrying a real .shell, the arch as a
            flex child inside it rather than an absolutely positioned
            one - which is what puts it exactly on the content edge,
            since the shell's own padding then applies to it - and a
            height taken from the band with the width following from
            the aspect ratio. It cannot stick out and it cannot be
            clipped, at any band height.

            Purely decorative, so aria-hidden and out of the tab
            order. */}
        {!meta && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 hidden min-[900px]:block"
          >
            <div className="shell flex h-full items-center justify-end py-5">
              <div
                className="relative h-full opacity-[0.35]"
                style={{
                  aspectRatio: '118 / 150',
                  maxHeight: '150px',
                  border: '1px solid var(--surface-accent, var(--color-gold))',
                  borderRadius: '999px 999px 0 0',
                }}
              >
                <span
                  className="absolute left-1/2 top-1/2 block -translate-x-1/2 -translate-y-1/2 rotate-45"
                  style={{
                    width: '9px',
                    height: '9px',
                    border: '1px solid var(--surface-accent, var(--color-gold))',
                  }}
                />
              </div>
            </div>
          </div>
        )}

    </Section>
  );
}
