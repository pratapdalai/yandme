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
 *
 * The capitals come from `uppercase`, not from the stored name, so the
 * mark reads YOU & ME while every sentence on the site reads You & Me.
 * They were the same string until the rename, when "Y & ME" was both
 * the mark and the prose; "YOU & ME" in a paragraph would shout.
 *
 * The new name is two characters longer, which at 0.32em tracking is
 * about 48px more mark. It keeps that tracking from 1024px up, where
 * there is room, and gives some back below - the alternative is a
 * wordmark that touches the hamburger on a 360px phone. nowrap because
 * a logo that wraps is not a logo.
 *
 * The step at 380px is for 320px screens, which the suite checks and
 * which this overflowed by 20px: a hamburger, three icons and their
 * gutters leave about 100px for the mark there, and the 360px size
 * needs 112. Four sizes for a wordmark is more than anyone wants, but
 * the alternative is a page that scrolls sideways on the narrowest
 * phone still in use.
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
      className={`font-display whitespace-nowrap text-[1.0625rem] uppercase leading-none tracking-[0.1em] min-[380px]:text-[1.1875rem] min-[380px]:tracking-[0.16em] sm:text-[1.375rem] sm:tracking-[0.24em] lg:text-[1.65rem] lg:tracking-[0.32em] ${className}`}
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
