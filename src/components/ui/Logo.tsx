import Link from 'next/link';
import { site } from '@/config/site';

/**
 * Typographic wordmark. Set as text rather than an image so it stays
 * crisp at every size and costs nothing to load. Swap the span for a
 * next/image if you commission a drawn logo later.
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
  const mark = (
    <span
      className={`font-display text-[1.6rem] leading-none tracking-[0.22em] sm:text-[1.75rem] ${className}`}
    >
      {brand}
    </span>
  );

  if (!asLink) return mark;

  return (
    <Link
      href="/"
      aria-label={`${brand} - home`}
      className="inline-block transition-opacity duration-500 hover:opacity-70"
    >
      {mark}
    </Link>
  );
}
