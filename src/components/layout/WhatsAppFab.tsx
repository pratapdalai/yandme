'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

import { WhatsAppIcon } from '@/components/ui/Icons';
import { useSettings, useWhatsAppLink } from '@/components/SettingsProvider';
import { useAnyOverlayOpen } from '@/lib/use-overlay';

/**
 * Floating WhatsApp action, phones and tablets only.
 *
 * Hidden from lg up: on a desktop the header already carries an
 * "Order on WhatsApp" button, and two of the same action on one screen
 * is one too many.
 *
 * It also gets out of the way in three more situations, because a
 * fixed button is the one element that cannot be scrolled away from:
 *
 *  - On a product page, which carries its own sticky order bar. Two
 *    WhatsApp actions stacked in one corner is the worst case.
 *  - While a sheet, menu, lightbox or the mini bag is open. A button
 *    floating on top of a modal belongs to nothing.
 *  - When the footer's own WhatsApp link is on screen. At the bottom
 *    of the page the floating copy was sitting directly on top of the
 *    footer's bottom row, hiding the thing it duplicates.
 */
export function WhatsAppFab() {
  const pathname = usePathname();
  const settings = useSettings();
  const whatsapp = useWhatsAppLink(
    `Hi ${settings.brandName}! I'd like to ask about a piece.`,
  );
  const [scrolled, setScrolled] = useState(false);
  const [footerLinkOnScreen, setFooterLinkOnScreen] = useState(false);
  const overlayOpen = useAnyOverlayOpen();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 420);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  /* Watch the footer's WhatsApp link rather than the footer itself: the
   * footer is tall, and hiding the button as soon as any part of it
   * appears would take the action away while there is still a screen of
   * links to read. */
  useEffect(() => {
    const link = document.querySelector('footer a[aria-label="Message us on WhatsApp"]');
    if (!link) return;

    const observer = new IntersectionObserver(
      ([entry]) => setFooterLinkOnScreen(Boolean(entry?.isIntersecting)),
      /* A little early, so the two never share the screen edge. */
      { rootMargin: '0px 0px 80px 0px' },
    );
    observer.observe(link);
    return () => observer.disconnect();
  }, [pathname]);

  if (pathname.startsWith('/product/')) return null;

  const visible = scrolled && !overlayOpen && !footerLinkOnScreen;

  return (
    <a
      href={whatsapp}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Message us on WhatsApp"
      className="safe-bottom-fab group fixed right-5 z-30 inline-flex h-12 w-12 items-center justify-center rounded-full border border-gold bg-whatsapp text-porcelain transition-all duration-500 ease-[var(--ease-luxe)] sm:right-7 sm:h-14 sm:w-14 lg:hidden"
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? 'translateY(0)' : 'translateY(0.75rem)',
        pointerEvents: visible ? 'auto' : 'none',
      }}
      tabIndex={visible ? undefined : -1}
      aria-hidden={visible ? undefined : true}
    >
      <WhatsAppIcon className="h-6 w-6 sm:h-7 sm:w-7" />
    </a>
  );
}
