'use client';

import { createContext, useContext } from 'react';

import type { SiteSettings } from '@/lib/settings';

/* Client components cannot read the database, so the root layout loads
 * the settings once and hands them down through here. Server components
 * call getSettings() directly instead. */

const SettingsContext = createContext<SiteSettings | null>(null);

export function SettingsProvider({
  value,
  children,
}: {
  value: SiteSettings;
  children: React.ReactNode;
}) {
  return (
    <SettingsContext.Provider value={value}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings(): SiteSettings {
  const value = useContext(SettingsContext);
  if (!value) {
    // Only possible if a client component is rendered outside the root
    // layout, which would be a wiring mistake rather than a user one.
    throw new Error('useSettings must be used inside SettingsProvider');
  }
  return value;
}

/** Built here so no caller has to remember the wa.me format. */
export function useWhatsAppLink(message: string): string {
  const { whatsappNumber } = useSettings();
  return `https://wa.me/${whatsappNumber.replace(/\D/g, '')}?text=${encodeURIComponent(message)}`;
}

export function useInstagramUrl(): string {
  const { instagramHandle } = useSettings();
  return `https://www.instagram.com/${instagramHandle.replace(/^@/, '')}/`;
}
