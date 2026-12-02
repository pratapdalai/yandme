'use client';

import { useEffect, useId, useRef, useState } from 'react';

import { ChevronDownIcon } from '@/components/ui/Icons';

/* ==================================================================
 *  Select
 *  ------------------------------------------------------------------
 *  A listbox, for the places where a native <select> cannot be made to
 *  match the page.
 *
 *  `appearance: none` styles the closed control and nothing else: the
 *  open list is drawn by the operating system, in the system font, at
 *  the system size, with the system highlight. On a page set in
 *  Cormorant and Jost that is the one element that looks borrowed.
 *
 *  Used ONLY where a mouse is: the shop's sort control is hidden below
 *  1024px, where the native picker is a full-screen wheel that is
 *  better than anything built here. Nothing on a phone should reach
 *  for this.
 *
 *  Keyboard, which is the part that is easy to ship broken because it
 *  looks identical with a mouse:
 *
 *    Closed   Enter, Space, Down, Up   open, focus the current option
 *    Open     Up / Down                move
 *             Home / End               first / last
 *             Enter / Space            choose, close, focus the button
 *             Escape                   close, choose nothing
 *             Tab                      close, let focus leave
 *
 *  Roving tabindex rather than aria-activedescendant: real focus on
 *  the option means the browser scrolls it into view and draws the
 *  focus ring itself, and both of those are things a virtual cursor
 *  has to reimplement.
 * ================================================================== */

export type SelectOption<T extends string> = {
  id: T;
  label: string;
};

export function Select<T extends string>({
  value,
  options,
  onChange,
  label,
  className = '',
}: {
  value: T;
  options: readonly SelectOption<T>[];
  onChange: (next: T) => void;
  /** Names the control for assistive tech; never drawn. */
  label: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listId = useId();
  const current = options.find((option) => option.id === value) ?? options[0];

  /* Focus the chosen option as the list appears. In an effect rather
   * than in the handler that opened it: the list does not exist yet at
   * the moment of the click. */
  useEffect(() => {
    if (!open) return;
    const list = listRef.current;
    const selected =
      list?.querySelector<HTMLElement>('[aria-selected="true"]') ??
      (list?.firstElementChild as HTMLElement | null);
    selected?.focus();
  }, [open]);

  /* Close on a click anywhere else, and on scroll - the list is
   * positioned against the button, so a page that scrolls under it
   * would leave it hanging in the wrong place. */
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (
        !buttonRef.current?.contains(target) &&
        !listRef.current?.contains(target)
      ) {
        setOpen(false);
      }
    };
    const onScroll = () => setOpen(false);
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('scroll', onScroll);
    };
  }, [open]);

  const close = (returnFocus: boolean) => {
    setOpen(false);
    if (returnFocus) buttonRef.current?.focus();
  };

  const choose = (next: T) => {
    onChange(next);
    close(true);
  };

  const moveTo = (index: number) => {
    const clamped = Math.max(0, Math.min(options.length - 1, index));
    const items = listRef.current?.children;
    (items?.[clamped] as HTMLElement | undefined)?.focus();
  };

  return (
    <div className={`relative ${className}`}>
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={`${label}: ${current?.label ?? ''}`}
        onClick={() => setOpen((was) => !was)}
        onKeyDown={(event) => {
          if (
            event.key === 'ArrowDown' ||
            event.key === 'ArrowUp' ||
            event.key === 'Enter' ||
            event.key === ' '
          ) {
            event.preventDefault();
            setOpen(true);
          }
        }}
        className="tap inline-flex items-center gap-2 pr-1 text-[0.8125rem] text-graphite transition-colors duration-300 hover:text-ink"
      >
        {current?.label}
        <ChevronDownIcon
          aria-hidden="true"
          className={`h-3.5 w-3.5 text-sienna transition-transform duration-300 ease-[var(--ease-luxe)] ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label={label}
          className="select-list absolute right-0 top-[calc(100%+0.25rem)] z-30 min-w-[11rem] border border-line bg-porcelain py-1 shadow-[0_12px_30px_-18px_rgba(31,77,63,0.45)]"
        >
          {options.map((option, index) => {
            const selected = option.id === value;
            return (
              /* eslint-disable-next-line jsx-a11y/role-has-required-aria-props --
                 aria-selected is set right below. */
              <li
                key={option.id}
                role="option"
                aria-selected={selected}
                tabIndex={selected ? 0 : -1}
                onClick={() => choose(option.id)}
                onKeyDown={(event) => {
                  switch (event.key) {
                    case 'ArrowDown':
                      event.preventDefault();
                      moveTo(index + 1);
                      break;
                    case 'ArrowUp':
                      event.preventDefault();
                      moveTo(index - 1);
                      break;
                    case 'Home':
                      event.preventDefault();
                      moveTo(0);
                      break;
                    case 'End':
                      event.preventDefault();
                      moveTo(options.length - 1);
                      break;
                    case 'Enter':
                    case ' ':
                      event.preventDefault();
                      choose(option.id);
                      break;
                    case 'Escape':
                      event.preventDefault();
                      close(true);
                      break;
                    case 'Tab':
                      close(false);
                      break;
                    default:
                      break;
                  }
                }}
                className={`flex min-h-11 cursor-pointer items-center justify-between gap-4 px-4 text-[0.8125rem] transition-colors duration-200 hover:bg-bone ${
                  selected ? 'text-sienna' : 'text-graphite'
                }`}
              >
                {option.label}
                {selected && (
                  <span aria-hidden="true" className="text-sienna">
                    &#9670;
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
