import Link from 'next/link';
import { site } from '@/config/site';

/**
 * Typographic wordmark. Set as text rather than an image so it stays
 * crisp at every size and costs nothing to load. Swap the span for a
 * next/image if you commission a drawn logo later.
 *
 * An ampersand anywhere in the name is set in italic accent - the one
 * flourish in the mark. It is split out of the string rather than
 * hard-coded so a brand renamed in the admin panel still renders, with
 * or without an "&".
 */
export function Logo({
  className = '',
  asLink = true,
  name,
}: {
  className?: string;
  asLink?: boolean;
  /** Falls back to the configured default when not supplied. */
  name?: string;
}) {
  const brand = name ?? site.name;
  const parts = brand.split('&');

  const mark = (
    <span
      className={`font-display text-[1.5rem] leading-none tracking-[0.32em] sm:text-[1.65rem] ${className}`}
    >
      {parts.map((part, index) => (
        <span key={index}>
          {index > 0 && (
            <em className="surface-accent italic">&amp;</em>
          )}
          {part}
        </span>
      ))}
    </span>
  );

  if (!asLink) return mark;

  return (
    <Link
      href="/"
      aria-label={`${brand} — home`}
      className="inline-flex min-h-11 items-center transition-opacity duration-500 hover:opacity-70"
    >
      {mark}
    </Link>
  );
}
