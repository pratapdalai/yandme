'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

import { signOut } from './actions';

/* ==================================================================
 *  The account menu
 *  ------------------------------------------------------------------
 *  Sign out, who you are signed in as, and the way back to the shop -
 *  behind one control in the top right, where every other admin puts
 *  it.
 *
 *  They used to sit loose in the header beside the navigation. Eight
 *  nav items and three loose controls do not fit on one line, so the
 *  row wrapped and "Sign out" landed underneath, on the left, reading
 *  as part of the navigation. Collapsing the three into one button
 *  fixes the placement and removes the thing that caused the wrap.
 * ================================================================== */

function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0]!.slice(0, 2).toUpperCase();
  return `${words[0]![0]}${words[1]![0]}`.toUpperCase();
}

export function AccountMenu({
  name,
  roleLabel,
  email,
}: {
  name: string;
  roleLabel: string;
  email: string;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
        /* Focus goes back to the control that opened it, or a keyboard
         * user is dropped at the top of the document. */
        buttonRef.current?.focus();
      }
    }

    function onPointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex min-h-11 items-center gap-2.5 pl-1 pr-2 text-left"
      >
        <span
          aria-hidden="true"
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ink text-[0.6875rem] tracking-[0.08em] text-porcelain"
        >
          {initialsOf(name)}
        </span>
        <span className="hidden sm:block">
          <span className="block text-[0.8125rem] leading-tight text-graphite">
            {name}
          </span>
          <span className="block text-[0.6875rem] leading-tight text-stone">
            {roleLabel}
          </span>
        </span>
        <svg
          aria-hidden="true"
          viewBox="0 0 10 6"
          className={`h-1.5 w-2.5 shrink-0 text-stone transition-transform duration-200 motion-reduce:transition-none ${
            open ? 'rotate-180' : ''
          }`}
        >
          <path
            d="M1 1l4 4 4-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          />
        </svg>
        <span className="sr-only">
          {open ? 'Close the account menu' : 'Open the account menu'}
        </span>
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Account"
          className="absolute right-0 top-[calc(100%+0.5rem)] z-50 w-60 border border-line bg-porcelain shadow-[0_12px_32px_rgba(31,28,26,0.12)]"
        >
          <div className="border-b border-line/70 px-4 py-3">
            <p className="text-[0.8125rem] leading-tight text-graphite">{name}</p>
            <p className="mt-0.5 truncate text-[0.6875rem] text-stone">{email}</p>
            <p className="mt-1 text-[0.6875rem] uppercase tracking-[0.14em] text-stone">
              {roleLabel}
            </p>
          </div>

          <Link
            href="/admin/security"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="flex min-h-11 items-center px-4 text-[0.8125rem] text-graphite hover:bg-bone/60"
          >
            Your security
          </Link>

          <Link
            href="/"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="flex min-h-11 items-center px-4 text-[0.8125rem] text-graphite hover:bg-bone/60"
          >
            View the shop
          </Link>

          <form action={signOut} className="border-t border-line/70">
            <button
              type="submit"
              role="menuitem"
              className="flex min-h-11 w-full items-center px-4 text-left text-[0.8125rem] text-maroon hover:bg-bone/60"
            >
              Sign out
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
