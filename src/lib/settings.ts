import 'server-only';

import { cache } from 'react';

import { db } from '@/db/client';
import { settings as settingsTable } from '@/db/schema';
import { PLACEHOLDER_WHATSAPP_NUMBER, site } from '@/config/site';
import { reconcile } from '@/lib/config-shape';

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

export type AboutPrinciple = { title: string; body: string };
export type AboutMilestone = { year: string; text: string };

/**
 * Every word and photograph on /about.
 *
 * Wording and imagery only. The arch frame, the alternating timeline
 * spine and the reveal timings stay in the page, so the copy can be
 * rewritten entirely without the layout being reachable from a
 * textarea.
 */
/**
 * The home page's wording and imagery.
 *
 * The hero's proportions, the arch, the turning seal and the order
 * the columns take on a phone stay in the components - those carry
 * measurements and the reasons behind them, and none of it is a
 * shopkeeper's decision.
 */
export type HomeContent = {
  heroEdgeLabel: string;
  heroEyebrow: string;
  heroLineOne: string;
  heroLineOneAccent: string;
  heroLineTwo: string;
  heroLineTwoAccent: string;
  heroLede: string;
  heroImageSrc: string;
  heroImageAlt: string;
  heroLookNumber: string;
  heroSealText: string;
  heroPrimaryLabel: string;
  heroPrimaryHref: string;
  heroSecondaryLabel: string;
  heroSecondaryHref: string;
  storyEyebrow: string;
  storyTitle: string;
  storyTitleAccent: string;
  storyImageSrc: string;
  storyImageAlt: string;
  storyParagraphs: string[];
  storyLinkLabel: string;
  storyLinkHref: string;
};

export type AboutContent = {
  eyebrow: string;
  title: string;
  titleAccent: string;
  lede: string;
  metaDescription: string;
  portraitSrc: string;
  portraitAlt: string;
  quote: string;
  paragraphs: string[];
  principlesEyebrow: string;
  principlesTitle: string;
  principlesAccent: string;
  principles: AboutPrinciple[];
  detailSrc: string;
  detailAlt: string;
  timelineEyebrow: string;
  timelineTitle: string;
  timelineAccent: string;
  timeline: AboutMilestone[];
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
  about: AboutContent;
  home: HomeContent;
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
  /* site.ts is `as const`, so everything in it is readonly. Copied
   * out rather than referenced, or the defaults would be the same
   * objects the resolved settings hand to components. */
  about: {
    ...site.about,
    paragraphs: [...site.about.paragraphs],
    principles: site.about.principles.map((item) => ({ ...item })),
    timeline: site.about.timeline.map((item) => ({ ...item })),
  },
  home: {
    ...site.home,
    storyParagraphs: [...site.home.storyParagraphs],
  },
};

const KEYS = Object.keys(DEFAULT_SETTINGS) as (keyof SiteSettings)[];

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
      (resolved[key] as SiteSettings[typeof key]) = reconcile(
        DEFAULT_SETTINGS[key],
        row.value,
      );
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
