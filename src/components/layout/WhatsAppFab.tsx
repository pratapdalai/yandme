'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

import { WhatsAppIcon } from '@/components/ui/Icons';
import { useSettings, useWhatsAppLink } from '@/components/SettingsProvider';

/**
 * Floating WhatsApp action. Appears once the visitor has committed to
 * scrolling, and stays out of the way on product pages, which carry
 * their own sticky order bar.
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
      className="fixed bottom-5 right-5 z-30 inline-flex h-12 w-12 items-center justify-center rounded-full bg-whatsapp text-white shadow-[0_10px_30px_-10px_rgba(0,0,0,0.45)] transition-all duration-500 ease-[var(--ease-luxe)] hover:scale-[1.06] sm:bottom-7 sm:right-7 sm:h-14 sm:w-14"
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
