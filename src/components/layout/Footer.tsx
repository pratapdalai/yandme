import Link from 'next/link';

import { Logo } from '@/components/ui/Logo';
import { Newsletter } from '@/components/ui/Newsletter';
import {
  InstagramIcon,
  MailIcon,
  PinIcon,
  WhatsAppIcon,
} from '@/components/ui/Icons';
import { footerNav, site } from '@/config/site';
import {
  instagramUrl,
  whatsappLinkFor,
  type SiteSettings,
} from '@/lib/settings';

export function Footer({ settings }: { settings: SiteSettings }) {
  const year = new Date().getFullYear();
  const whatsapp = whatsappLinkFor(
    settings.whatsappNumber,
    `Hi ${settings.brandName}! I'd like to ask about a piece.`,
  );
  const instagram = instagramUrl(settings.instagramHandle);

  return (
    <footer className="border-t border-line/70 bg-bone/60">
      <div className="shell">
        {/* Newsletter + wordmark */}
        <div className="grid gap-12 py-16 lg:grid-cols-[1.1fr_1fr] lg:gap-20 lg:py-14">
          <div>
            <Logo asLink={false} className="text-ink" name={settings.brandName} />
            <p className="font-display mt-4 max-w-sm text-[1.375rem] leading-[1.3] text-graphite">
              New pieces, in small numbers, told first to the people on this
              list.
            </p>
            <div className="mt-6">
              <Newsletter />
            </div>
            <p className="mt-4 max-w-sm text-[0.75rem] leading-relaxed text-stone">
              One or two emails a month. No resale of your details, ever.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
            {footerNav.map((column) => (
              <nav key={column.heading} aria-label={column.heading}>
                <h2 className="eyebrow text-stone">{column.heading}</h2>
                <ul className="mt-5 space-y-3">
                  {column.links.map((link) => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        className="link-sweep text-[0.875rem] text-graphite"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>

        {/* Contact strip */}
        <div className="grid gap-6 border-t border-line/70 py-10 sm:grid-cols-2 lg:grid-cols-4">
          <a
            href={whatsapp}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex items-start gap-3"
          >
            <WhatsAppIcon className="mt-0.5 h-4 w-4 shrink-0 text-stone" />
            <span>
              <span className="eyebrow block text-stone">WhatsApp</span>
              <span className="mt-1 block text-[0.875rem] text-graphite transition-colors duration-500 group-hover:text-sienna">
                {settings.whatsappDisplay}
              </span>
            </span>
          </a>

          <a
            href={instagram}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex items-start gap-3"
          >
            <InstagramIcon className="mt-0.5 h-4 w-4 shrink-0 text-stone" />
            <span>
              <span className="eyebrow block text-stone">Instagram</span>
              <span className="mt-1 block text-[0.875rem] text-graphite transition-colors duration-500 group-hover:text-sienna">
                @{settings.instagramHandle}
              </span>
            </span>
          </a>

          <a href={`mailto:${settings.email}`} className="group flex items-start gap-3">
            <MailIcon className="mt-0.5 h-4 w-4 shrink-0 text-stone" />
            <span>
              <span className="eyebrow block text-stone">Email</span>
              <span className="mt-1 block text-[0.875rem] text-graphite transition-colors duration-500 group-hover:text-sienna">
                {settings.email}
              </span>
            </span>
          </a>

          <p className="flex items-start gap-3">
            <PinIcon className="mt-0.5 h-4 w-4 shrink-0 text-stone" />
            <span>
              <span className="eyebrow block text-stone">Studio</span>
              <span className="mt-1 block text-[0.875rem] text-graphite">
                {settings.location}
              </span>
            </span>
          </p>
        </div>

        {/* Legal line */}
        <div className="flex flex-col gap-3 border-t border-line/70 py-8 text-[0.75rem] text-stone sm:flex-row sm:items-center sm:justify-between">
          <p>
            &copy; {year} {settings.brandName}. All rights reserved.
          </p>
          <p className="flex items-center gap-4">
            <Link href="/admin/login" className="link-sweep" rel="nofollow">
              Staff sign in
            </Link>
            <span aria-hidden="true" className="text-line">
              &middot;
            </span>
            <span>{settings.tagline}</span>
            <span aria-hidden="true" className="text-line">
              &middot;
            </span>
            <span>Made in India</span>
          </p>
        </div>
      </div>
    </footer>
  );
}
