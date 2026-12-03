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
 * THE AMPERSAND IS THE MARK. Cormorant Garamond's italic "&" is a
 * calligraphic Et-ligature with a swept tail, and at the same size as
 * the capitals it reads as a gap rather than as a glyph. At 1.55em it
 * becomes the thing you remember, which is the whole job of a wordmark
 * built from a typeface everyone else can also licence.
 *
 * It gets its presence from SIZE, not weight, and that is a constraint
 * rather than a preference: the roman face is variable (300-600, one
 * file) but the italic is a single static 400. Ask for italic 600 and
 * the browser synthesises it by shearing and smearing the 400, which on
 * a face with this much thick-thin contrast looks like a printing
 * fault. So the capitals drop to 350 - free, same variable file - and
 * the contrast comes from the weight difference rather than from
 * bolding anything.
 *
 * The negative space is hand-balanced. letter-spacing applies AFTER
 * each character, so the inherited tracking would hang a full 0.32em
 * off the ampersand's tail and push the M away; tracking-[0em] takes
 * that back, and the small left margin replaces it with a gap matched
 * by eye to the italic's own right side bearing.
 *
 * BELOW 380px THE AMPERSAND IS SMALLER AND THE TRACKING TIGHTER, and
 * that pairing is load-bearing rather than taste. The mark was already
 * filling every pixel it had on a 320px screen - measured, 92px of
 * mark against 92px of room, nothing spare - so the hero ampersand at
 * full size pushed the account icon 7px past the edge and gave the
 * whole page a horizontal scrollbar. Width has to come from somewhere,
 * and tracking is the right donor: a larger ampersand reads as more
 * generous spacing anyway, so 0.06em there looks intentional in a way
 * that a shrunken wordmark would not. 1.3em at 0.06em measures 91px,
 * one better than the mark this replaced. From 380px up there is room
 * for the full 1.55em.
 *
 * So: if you touch the size, the tracking or the ampersand, re-measure
 * at 320px and check document.scrollWidth, not just that it looks
 * right. It looked right at 7px of overflow too.
 *
 * THE HAIRLINE RULE sits under the mark at 72% of its width, and the
 * 0.38em above it is measured rather than chosen. The row is set
 * leading-none, so its box is one em tall while the ampersand inside it
 * is 1.55em and hangs well below that box: the rule is pushed down by
 * the ampersand's descender, not by the letters. Too tight and the
 * tail rests on the line; too loose and the rule stops belonging to
 * the wordmark and starts looking like a second header border. 0.38em
 * clears the tail by 5-6px at every width and still reads as part of
 * the mark. It is aria-hidden - it says nothing the name does not.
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
      className={`font-display inline-flex flex-col items-center text-[1.0625rem] uppercase leading-none tracking-[0.06em] [font-weight:350] min-[380px]:text-[1.1875rem] min-[380px]:tracking-[0.16em] sm:text-[1.375rem] sm:tracking-[0.24em] lg:text-[1.65rem] lg:tracking-[0.32em] ${className}`}
    >
      {/* The trailing negative margin cancels the letter-space that
          hangs off the final E. Without it the box is a whole tracking
          step wider than the ink on the right only, which pushes the
          mark off-centre in the header and would hang the rule below
          to the left of the letters it belongs to. */}
      <span className="-mr-[0.06em] whitespace-nowrap min-[380px]:-mr-[0.16em] sm:-mr-[0.24em] lg:-mr-[0.32em]">
        {parts.map((part, index) => (
          <span key={index}>
            {index > 0 && (
              <em className="surface-accent ml-[0.05em] mr-[0.01em] text-[1.3em] italic min-[380px]:text-[1.55em] tracking-[0em] [font-weight:400] [vertical-align:-0.1em]">
                &amp;
              </em>
            )}
            {part}
          </span>
        ))}
      </span>
      <span
        aria-hidden="true"
        className="surface-accent mt-[0.38em] block h-px w-[72%] bg-current opacity-50"
      />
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
