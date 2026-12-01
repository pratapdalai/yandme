import 'server-only';

import { cache } from 'react';

import { db } from '@/db/client';
import { settings as settingsTable } from '@/db/schema';
import { PLACEHOLDER_WHATSAPP_NUMBER, site } from '@/config/site';

/* ==================================================================
 *  Editable settings
 *  ------------------------------------------------------------------
 *  src/config/site.ts holds the DEFAULTS and defines the shape. Rows
 *  in the settings table override them.
 *
 *  That order matters: an empty table, or a database that cannot be
 *  reached while the site is being built, still produces a working
 *  shop with sensible wording rather than a page of blanks.
 *
 *  Only the fields a shopkeeper would reasonably change live here.
 *  Anything structural stays in code, where it can be reviewed.
 * ================================================================== */

export type TrustPoint = {
  icon: string;
  title: string;
  body: string;
};

export type SiteSettings = {
  brandName: string;
  tagline: string;
  description: string;
  whatsappNumber: string;
  whatsappDisplay: string;
  instagramHandle: string;
  email: string;
  location: string;
  announcements: string[];
  trustPoints: TrustPoint[];
  freeShippingThresholdPaise: number;
  shippingFlatPaise: number;
  sellerState: string;
  gstin: string;
};

/** Used whenever the database has nothing to say. */
export const DEFAULT_SETTINGS: SiteSettings = {
  brandName: site.name,
  tagline: site.tagline,
  description: site.description,
  whatsappNumber: site.whatsapp.number,
  whatsappDisplay: site.whatsapp.display,
  instagramHandle: site.instagram.handle,
  email: site.email,
  location: site.location,
  announcements: [...site.announcements],
  trustPoints: site.trustPoints.map((point) => ({ ...point })),
  freeShippingThresholdPaise: site.commerce.freeShippingThresholdPaise,
  shippingFlatPaise: site.commerce.shippingFlatPaise,
  sellerState: site.commerce.sellerState,
  gstin: site.commerce.gstin,
};

const KEYS = Object.keys(DEFAULT_SETTINGS) as (keyof SiteSettings)[];

/** A stored value is only used if it still looks like the right shape. */
function coerce<K extends keyof SiteSettings>(
  key: K,
  value: unknown,
): SiteSettings[K] | null {
  const fallback = DEFAULT_SETTINGS[key];

  if (typeof fallback === 'string') {
    return typeof value === 'string' && value.trim()
      ? (value as SiteSettings[K])
      : null;
  }
  if (typeof fallback === 'number') {
    return typeof value === 'number' && Number.isFinite(value) && value >= 0
      ? (value as SiteSettings[K])
      : null;
  }
  if (key === 'announcements') {
    return Array.isArray(value) &&
      value.every((item) => typeof item === 'string')
      ? (value as SiteSettings[K])
      : null;
  }
  if (key === 'trustPoints') {
    return Array.isArray(value) &&
      value.every(
        (item) =>
          item &&
          typeof item === 'object' &&
          typeof (item as TrustPoint).title === 'string',
      )
      ? (value as SiteSettings[K])
      : null;
  }
  return null;
}

/**
 * The live settings.
 *
 * cache() dedupes within a render. If the query throws - no table yet,
 * database down mid-build - the defaults are returned rather than the
 * page failing, because a shop with slightly stale wording beats no
 * shop at all.
 */
export const getSettings = cache(async (): Promise<SiteSettings> => {
  try {
    const rows = await db
      .select({ key: settingsTable.settingKey, value: settingsTable.value })
      .from(settingsTable);

    const resolved = { ...DEFAULT_SETTINGS };
    for (const row of rows) {
      const key = row.key as keyof SiteSettings;
      if (!KEYS.includes(key)) continue;
      const value = coerce(key, row.value);
      if (value !== null) {
        (resolved[key] as SiteSettings[typeof key]) = value;
      }
    }
    return resolved;
  } catch (error) {
    console.error('[settings] falling back to defaults:', error);
    return DEFAULT_SETTINGS;
  }
});

/** Write changed settings. Only known keys are accepted. */
export async function saveSettings(
  patch: Partial<SiteSettings>,
  updatedBy: string,
): Promise<void> {
  const now = new Date();

  for (const [key, value] of Object.entries(patch)) {
    if (!KEYS.includes(key as keyof SiteSettings)) continue;
    if (value === undefined) continue;

    await db
      .insert(settingsTable)
      .values({ settingKey: key, value, updatedAt: now, updatedBy })
      .onDuplicateKeyUpdate({ set: { value, updatedAt: now, updatedBy } });
  }
}

/* ------------------------------------------------------------------ */
/*  Derived helpers, so callers never rebuild these by hand           */
/* ------------------------------------------------------------------ */

export const instagramUrl = (handle: string) =>
  `https://www.instagram.com/${handle.replace(/^@/, '')}/`;

export function whatsappLinkFor(number: string, message: string): string {
  return `https://wa.me/${number.replace(/\D/g, '')}?text=${encodeURIComponent(message)}`;
}

/** True while the WhatsApp number is still the shipped placeholder. */
export const isPlaceholderNumber = (number: string) =>
  number.replace(/\D/g, '') === PLACEHOLDER_WHATSAPP_NUMBER;
