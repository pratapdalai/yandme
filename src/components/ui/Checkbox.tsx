import type { ReactNode } from 'react';

/* ==================================================================
 *  Checkbox
 *  ------------------------------------------------------------------
 *  The square box with a drawn tick, as the shop filters use.
 *
 *  The checkout's marketing opt-in was a bare <input type="checkbox">
 *  with an accent-color - the operating system's box, in the operating
 *  system's shape, next to a form built out of this site's own fields.
 *  The filters already had the right one; it was written inline in
 *  ShopBrowser, so there was nothing to reuse.
 *
 *  The real input is still a real input - sr-only rather than hidden,
 *  so it keeps its own focus, its own keyboard behaviour and its own
 *  name when the form posts. Everything visible is a sibling driven by
 *  :checked, which is why this needs no state and works in a server
 *  component.
 * ================================================================== */

export function CheckboxBox() {
  return (
    <span
      aria-hidden="true"
      className="check-box inline-flex h-[1.05rem] w-[1.05rem] shrink-0 items-center justify-center border border-line transition-colors duration-300"
    >
      <svg
        viewBox="0 0 24 24"
        className="h-3 w-3 text-porcelain opacity-0 transition-opacity duration-200"
        fill="none"
        stroke="currentColor"
        strokeWidth={3}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M4.5 12.5l5 5 10-11" />
      </svg>
    </span>
  );
}

export function Checkbox({
  name,
  value,
  defaultChecked,
  children,
  className = '',
}: {
  name: string;
  value?: string;
  defaultChecked?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={`flex cursor-pointer items-start gap-3 ${className}`}>
      <input
        type="checkbox"
        name={name}
        value={value}
        defaultChecked={defaultChecked}
        className="check-input sr-only"
      />
      <span className="mt-px">
        <CheckboxBox />
      </span>
      <span className="text-[0.8125rem] leading-relaxed text-graphite">
        {children}
      </span>
    </label>
  );
}
