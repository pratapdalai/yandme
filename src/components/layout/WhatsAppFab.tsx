'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

import { WhatsAppIcon } from '@/components/ui/Icons';
import { useSettings, useWhatsAppLink } from '@/components/SettingsProvider';

/**
 * Floating WhatsApp action, phones and tablets only.
 *
 * Hidden from lg up: on a desktop the header already carries an
 * "Order on WhatsApp" button, and two of the same action on one
 * screen is one too many. Also stays out of the way on product
 * pages, which carry their own sticky order bar.
 */
export function WhatsAppFab() {
  const pathname = usePathname();
  const settings = useSettings();
  const whatsapp = useWhatsAppLink(
    `Hi ${settings.brandName}! I'd like to ask about a piece.`,
  );
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 420);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  if (pathname.startsWith('/product/')) return null;

  return (
    <a
      href={whatsapp}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Message us on WhatsApp"
      className="safe-bottom-fab group fixed right-5 z-30 inline-flex h-12 w-12 items-center justify-center rounded-full border border-gold bg-whatsapp text-porcelain transition-all duration-500 ease-[var(--ease-luxe)] sm:bottom-7 sm:right-7 sm:h-14 sm:w-14 lg:hidden"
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
