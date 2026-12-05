import Link from 'next/link';

import { FooterLinkGroup } from '@/components/layout/FooterLinkGroup';
import { Logo } from '@/components/ui/Logo';
import { Newsletter } from '@/components/ui/Newsletter';
import { TempleBorder } from '@/components/ui/Ornament';
import {
  InstagramIcon,
  MailIcon,
  PinIcon,
  WhatsAppIcon,
} from '@/components/ui/Icons';
import { footerNav, site } from '@/config/site';
import type { CategoryView } from '@/db/queries/catalogue';
import {
  instagramUrl,
  whatsappLinkFor,
  type SiteSettings,
} from '@/lib/settings';

/* ==================================================================
 *  Footer
 *  ------------------------------------------------------------------
 *  The tail of every page, in one fixed order:
 *
 *    trust strip (light, rendered by the layout)
 *      -> TempleBorder
 *      -> newsletter (noir)
 *      -> link columns (noir)
 *      -> copyright bar
 *
 *  Exactly one temple border, at the top. The previous version put one
 *  above the links and another above the newsletter, and because the
 *  newsletter sat last in the file it rendered *below* the copyright
 *  line - a sign-up form after the legal small print, which is both
 *  wrong and invisible.
 *
 *  Statutory lines (registered address, GSTIN, grievance officer) are
 *  required of an Indian online seller but are facts about a real
 *  business, so they are empty in config and each renders only when
 *  filled in. A missing line is omitted rather than faked.
 * ================================================================== */

export function Footer({
  settings,
  categories,
}: {
  settings: SiteSettings;
  /** Only the categories a customer can actually shop. */
  categories: CategoryView[];
}) {
  /* An empty category is dropped from the footer the same way it is
   * dropped from the tiles and the filters, and for the same reason: a
   * menu entry that leads to "nothing here yet" wastes a tap and,
   * worse, reads as a shop that has run out.
   *
   * Filtered rather than removed from footerNav, because that list is
   * also where the non-shop columns live and most of its entries are
   * not categories at all. Anything that is not a /collections/ link
   * passes through untouched, so this keeps working if a column is
   * added later - and a category that refills comes back on its own,
   * with nothing to remember. */
  const shoppable = new Set(categories.map((category) => category.id));
  const nav = footerNav.map((column) => ({
    ...column,
    links: column.links.filter((link) => {
      const slug = link.href.startsWith('/collections/')
        ? link.href.slice('/collections/'.length)
        : null;
      return slug === null || shoppable.has(slug);
    }),
  }));

  const year = new Date().getFullYear();
  const whatsapp = whatsappLinkFor(
    settings.whatsappNumber,
    `Hi ${settings.brandName}! I'd like to ask about a piece.`,
  );
  const instagram = instagramUrl(settings.instagramHandle);
  const officer = site.grievanceOfficer;

  const legalBits = [
    site.legalName,
    site.registeredAddress,
    site.commerce.gstin ? `GSTIN ${site.commerce.gstin}` : '',
  ].filter(Boolean);

  const officerBits = [
    officer.name,
    officer.designation,
    officer.email,
    officer.phone,
  ].filter(Boolean);

  return (
    <footer>
      <TempleBorder id="footer" />

      {/* Newsletter
        *
        * Two columns from lg up, one below it. Centred, the form was a
        * 448px column inside a 1512px band: 70% of the width empty and
        * the content forced downwards to compensate, 390px of green for
        * a heading, two lines and one input. Side by side it uses the
        * width it already had and the band comes in at roughly 240px.
        *
        * The phone keeps the original centred stack - at 390px wide
        * there is no second column to move anything into. */}
      <div className="tone-noir">
        <div className="shell py-10 lg:py-12">
          <div className="grid gap-8 lg:grid-cols-2 lg:items-center lg:gap-16">
            <div className="text-center lg:text-left">
              <h2 className="font-display display-md">
                First to know about{' '}
                <em className="surface-accent italic">new drops.</em>
              </h2>
              <p className="mx-auto mt-4 max-w-md text-[0.9375rem] leading-relaxed text-sage lg:mx-0">
                One or two emails a month, when something leaves the cutting
                table. No resale of your details, ever.
              </p>
            </div>

            {/* text-left because a label above an input reads as part of
              * the field; centred, it detaches from it. */}
            <div className="mx-auto w-full max-w-md text-left lg:mr-0">
              <Newsletter />
            </div>
          </div>
        </div>
      </div>

      {/* Links */}
      <div className="tone-noir border-t border-emerald-line/40">
        <div className="shell">
          {/* The wordmark used to have a 196px band of its own between
            * the newsletter and these columns. It said nothing the
            * header had not already said, and it was the second half of
            * 586px of near-empty green standing between someone who has
            * just scrolled a collection and the Shipping & Returns link
            * they were looking for. Folded in as a fifth column it
            * still opens the footer, and costs nothing. */}
          <div className="grid gap-10 py-10 sm:grid-cols-2 lg:grid-cols-5 lg:py-12">
            {/* Spans both columns on a tablet so the four link lists
              * below it still pair off evenly; one column of five on a
              * desktop. Smaller than the 1.5rem it was set at when it
              * had a band to itself - it is a column heading now, not a
              * centrepiece. */}
            <div className="sm:col-span-2 lg:col-span-1">
              <Logo asLink={false} name={settings.brandName} />
              <p className="font-display mt-4 max-w-xs text-[1.25rem] leading-[1.3]">
                Made by hand,{' '}
                <em className="surface-accent italic">for you.</em>
              </p>
            </div>

              {/* Accordions on a phone, plain lists from 640px up - see
                  FooterLinkGroup. "Talk to us" below stays open, since it
                  is the one column somebody is looking for. */}
              {nav.map((column) => (
                <FooterLinkGroup
                  key={column.heading}
                  heading={column.heading}
                  links={column.links}
                />
              ))}

            <div>
              {/* .eyebrow, like every other small label on the site.
                  These four headings were <h2>s carrying size and
                  tracking utilities but no font-family, and h1-h6 set
                  the display face in the base layer - so SHOP, THE
                  HOUSE, HELP and TALK TO US came out in Cormorant
                  while the identical labels above them came out in
                  Jost. Same bug .eyebrow itself had. */}
              <h2 className="eyebrow text-gold">Talk to us</h2>
              <ul className="mt-5 space-y-4">
                <li>
                  <a
                    href={whatsapp}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex items-start gap-3"
                  >
                    <WhatsAppIcon className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                    <span>
                      <span className="block text-[0.8125rem] uppercase tracking-[0.16em] text-sage">
                        WhatsApp
                      </span>
                      <span className="mt-1 block text-[0.875rem] text-bone transition-colors duration-500 group-hover:text-gold">
                        {settings.whatsappDisplay}
                      </span>
                    </span>
                  </a>
                </li>
                <li>
                  <a
                    href={instagram}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex items-start gap-3"
                  >
                    <InstagramIcon className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                    <span>
                      <span className="block text-[0.8125rem] uppercase tracking-[0.16em] text-sage">
                        Instagram
                      </span>
                      <span className="mt-1 block text-[0.875rem] text-bone transition-colors duration-500 group-hover:text-gold">
                        @{settings.instagramHandle}
                      </span>
                    </span>
                  </a>
                </li>
                <li>
                  <a
                    href={`mailto:${settings.email}`}
                    className="group flex items-start gap-3"
                  >
                    <MailIcon className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                    <span>
                      <span className="block text-[0.8125rem] uppercase tracking-[0.16em] text-sage">
                        Email
                      </span>
                      <span className="mt-1 block text-[0.875rem] text-bone transition-colors duration-500 group-hover:text-gold">
                        {settings.email}
                      </span>
                    </span>
                  </a>
                </li>
                <li className="flex items-start gap-3">
                  <PinIcon className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                  <span>
                    <span className="block text-[0.8125rem] uppercase tracking-[0.16em] text-sage">
                      Studio
                    </span>
                    <span className="mt-1 block text-[0.875rem] text-bone">
                      {settings.location}
                    </span>
                  </span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* Copyright bar */}
      <div className="tone-noir border-t border-emerald-line/40">
        <div className="shell">
          <div className="flex flex-col gap-5 py-8 text-[0.8125rem] text-sage lg:flex-row lg:items-start lg:justify-between lg:gap-12">
            <div className="space-y-1.5 leading-relaxed">
              <p>
                &copy; {year} {settings.brandName}. All rights reserved.
              </p>
              {legalBits.length > 0 && (
                <p>{legalBits.join(' · ')}</p>
              )}
              {officerBits.length > 0 && (
                <p>Grievance officer: {officerBits.join(', ')}</p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-3 lg:shrink-0 lg:justify-end">
              {/* The glyph stays 16px; the hit area is 44. Negative
                  margin keeps the row looking the same width it did
                  while the target grows around the icon. */}
              <a
                href={instagram}
                target="_blank"
                rel="noopener noreferrer"
                className="-m-3 inline-flex h-11 w-11 items-center justify-center transition-colors duration-500 hover:text-gold"
                aria-label={`${settings.brandName} on Instagram`}
              >
                <InstagramIcon className="h-4 w-4" />
              </a>
              <a
                href={whatsapp}
                target="_blank"
                rel="noopener noreferrer"
                className="-m-3 inline-flex h-11 w-11 items-center justify-center transition-colors duration-500 hover:text-gold"
                aria-label="Message us on WhatsApp"
              >
                <WhatsAppIcon className="h-4 w-4" />
              </a>
              <span>Made in India</span>
              <span>Prices include GST</span>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
