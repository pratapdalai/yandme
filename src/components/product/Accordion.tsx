import { PlusIcon } from '@/components/ui/Icons';
import type { ReactNode } from 'react';

/**
 * Native <details> - keyboard and screen-reader behaviour for free, and
 * it works before any JavaScript arrives.
 */
export function Accordion({
  title,
  children,
  defaultOpen = false,
  plain = false,
}: {
  title: string;
  children: ReactNode;
  defaultOpen?: boolean;
  /** Sentence-case heading - for questions, which read badly in caps. */
  plain?: boolean;
}) {
  return (
    <details
      className="group border-b border-line/70 [&_summary::-webkit-details-marker]:hidden"
      open={defaultOpen}
    >
      <summary className="flex min-h-[44px] cursor-pointer items-center justify-between gap-4 py-5">
        <span
          className={
            plain ? 'font-display pr-2 text-[1.0625rem]' : 'eyebrow'
          }
        >
          {title}
        </span>
        <PlusIcon className="surface-accent h-4 w-4 shrink-0 transition-transform duration-500 ease-[var(--ease-luxe)] group-open:rotate-45" />
      </summary>
      <div className="surface-text pb-6 text-[0.9375rem] leading-relaxed">
        {children}
      </div>
    </details>
  );
}

export function AccordionList({ items }: { items: string[] }) {
  return (
    <ul className="space-y-2">
      {items.map((item) => (
        <li key={item} className="flex gap-3">
          <span aria-hidden="true" className="mt-[0.6rem] h-px w-3 shrink-0 bg-line" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}
