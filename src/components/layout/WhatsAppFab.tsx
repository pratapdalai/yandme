'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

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
 * It also gets out of the way in four more situations, because a
 * fixed button is the one element that cannot be scrolled away from:
 *
 *  - On any page with a sticky bottom bar of its own: the product
 *    page, the bag and checkout. Two actions in one corner is the
 *    worst case, and on the bag and checkout the other one is the
 *    only reason the page exists.
 *  - While a sheet, menu, lightbox or the mini bag is open. A button
 *    floating on top of a modal belongs to nothing.
 *  - When the footer's own WhatsApp link is on screen. At the bottom
 *    of the page the floating copy was sitting directly on top of the
 *    footer's bottom row, hiding the thing it duplicates.
 *  - While the page is being scrolled DOWN. See below.
 */
export function WhatsAppFab() {
  const pathname = usePathname();
  const settings = useSettings();
  const whatsapp = useWhatsAppLink(
    `Hi ${settings.brandName}! I'd like to ask about a piece.`,
  );
  const [onDuty, setOnDuty] = useState(false);
  const [footerLinkOnScreen, setFooterLinkOnScreen] = useState(false);
  const overlayOpen = useAnyOverlayOpen();

  /* Follows the direction of travel: gone while you are reading down
   * the page, back the moment you turn around.
   *
   * It used to appear at scrollY 420 and then stay for the rest of the
   * page, which is how it came to be sitting on the shop grid's "+"
   * buttons and over the middle of paragraphs on /about. A 44px circle
   * fixed to the bottom right of a phone covers something on every
   * page eventually; the only question is whether it is covering it
   * while you are looking.
   *
   * Scrolling up is the gesture of somebody who has stopped reading
   * and is looking for a control, so that is when it comes back.
   *
   * The threshold is 8px rather than 0, because momentum scrolling on
   * iOS reports single-pixel reversals all the way through a flick,
   * and a button that flickered in and out of a downward swipe would
   * be worse than one that stayed. The last position is a ref, not
   * state - it changes on every scroll event and nothing renders from
   * it. */
  const lastY = useRef(0);
  useEffect(() => {
    lastY.current = window.scrollY;

    const onScroll = () => {
      const y = window.scrollY;
      const delta = y - lastY.current;

      if (y < 420) {
        /* Near the top of the page the header's own WhatsApp action is
         * either on screen or one small scroll away. */
        setOnDuty(false);
        lastY.current = y;
        return;
      }

      if (delta > 8) {
        setOnDuty(false);
        lastY.current = y;
      } else if (delta < -8) {
        setOnDuty(true);
        lastY.current = y;
      }
    };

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

  /* Pages that carry a sticky bottom bar of their own. Checked with
   * startsWith so /cart and /checkout cover their sub-paths too. */
  if (
    pathname.startsWith('/product/') ||
    pathname.startsWith('/cart') ||
    pathname.startsWith('/checkout')
  ) {
    return null;
  }

  const visible = onDuty && !overlayOpen && !footerLinkOnScreen;

  return (
    <a
      href={whatsapp}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Message us on WhatsApp"
      /* 44px, and 44px on a tablet too. It was 48 going on 56, which
         is a size that belongs to a primary action - this is a
         secondary way of asking a question. */
      className="safe-bottom-fab group fixed right-5 z-30 inline-flex h-11 w-11 items-center justify-center rounded-full border border-gold bg-whatsapp text-porcelain transition-all duration-500 ease-[var(--ease-luxe)] sm:right-7 lg:hidden"
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? 'translateY(0)' : 'translateY(0.75rem)',
        pointerEvents: visible ? 'auto' : 'none',
      }}
      tabIndex={visible ? undefined : -1}
      aria-hidden={visible ? undefined : true}
    >
      <WhatsAppIcon className="h-[1.3rem] w-[1.3rem]" />
    </a>
  );
}
