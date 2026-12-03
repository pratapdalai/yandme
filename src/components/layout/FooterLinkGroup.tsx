'use client';

import Link from 'next/link';
import { useId, useState } from 'react';

import type { NavLink } from '@/config/site';

/* ==================================================================
 *  FooterLinkGroup
 *  ------------------------------------------------------------------
 *  One column of footer links: an accordion on a phone, a plain list
 *  from 640px up.
 *
 *  Three lists of five or six links stacked on a phone made the footer
 *  about a screen and a half of nothing but links, so reaching the
 *  legal line at the bottom meant scrolling past all of it. Closed by
 *  default, which is the point - an accordion that starts open has
 *  saved nobody anything.
 *
 *  The heading exists twice on purpose: a button below 640px and a
 *  plain heading above it. The alternative is a button that does
 *  nothing on desktop, and a control that cannot be operated is worse
 *  than a duplicated string that only one breakpoint ever renders.
 * ================================================================== */

export function FooterLinkGroup({
  heading,
  links,
}: {
  heading: string;
  links: readonly NavLink[];
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();

  return (
    <nav aria-label={heading} className="border-b border-emerald-line/40 sm:border-0">
      {/* Phone: a 48px row that toggles. */}
      <h2 className="sm:hidden">
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-controls={panelId}
          /* 56px. It was 48, which on a phone is a row of four
             accordions reading as a dense list rather than as four
             things you can open - and 56 is what the brief asks for.
             items-center keeps the label on the row's optical centre,
             which .eyebrow's line-height: 1 makes exact. */
          className="eyebrow flex min-h-14 w-full items-center justify-between gap-4 text-left text-gold"
        >
          {heading}
          <PlusMinus open={open} />
        </button>
      </h2>

      {/* 640px and up: no control, just the heading. */}
      <h2 className="eyebrow hidden text-gold sm:block">
        {heading}
      </h2>

      <ul
        id={panelId}
        className={`space-y-3 pb-5 sm:mt-5 sm:block sm:pb-0 ${
          open ? 'block' : 'hidden'
        }`}
      >
        {links.map((link) => (
          <li key={link.href}>
            <Link
              href={link.href}
              className="link-sweep inline-flex min-h-11 items-center text-[0.875rem] text-bone transition-colors duration-500 hover:text-gold sm:min-h-0"
            >
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/**
 * A plus that loses its upright stroke when open.
 *
 * Drawn here rather than rotating the shared PlusIcon 45 degrees: that
 * makes a cross, which reads as "close this" rather than "collapse
 * this", and the two mean different things in a footer.
 */
function PlusMinus({ open }: { open: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 14 14"
      className="h-3.5 w-3.5 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.25"
      strokeLinecap="round"
    >
      <path d="M1 7h12" />
      <path
        d="M7 1v12"
        className="origin-center transition-transform duration-300 ease-[var(--ease-luxe)]"
        style={{ transform: open ? 'scaleY(0)' : 'scaleY(1)' }}
      />
    </svg>
  );
}
