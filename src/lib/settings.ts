import 'server-only';

import { cache } from 'react';

import { db } from '@/db/client';
import { settings as settingsTable } from '@/db/schema';
import { PLACEHOLDER_WHATSAPP_NUMBER, site } from '@/config/site';
import {
  instagramPosts,
  lookbookIntro,
  looks as defaultLooks,
} from '@/data/lookbook';
import { policies as defaultPolicies } from '@/data/policies';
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

/**
 * One plate in the lookbook.
 *
 * width and height are the file's own, and they are what keeps layout
 * shift at zero - the browser reserves the right box before the image
 * arrives. They are recorded when a photograph is uploaded rather than
 * typed, because a number that disagrees with the file is worse than
 * no number at all.
 *
 * productSlug may be empty, meaning the plate links nowhere.
 */
export type LookbookPlate = {
  id: string;
  title: string;
  caption: string;
  src: string;
  alt: string;
  width: number;
  height: number;
  productSlug: string;
};

/** One tile in the Instagram strip. href empty means it links nowhere. */
export type InstagramTile = {
  src: string;
  alt: string;
  href: string;
};

export type LookbookContent = {
  season: string;
  title: string;
  coverSrc: string;
  coverAlt: string;
  standfirst: string;
  credits: string[];
  looks: LookbookPlate[];
  instagram: InstagramTile[];
};

export type ContactFaq = { question: string; answer: string };

export type ContactContent = {
  eyebrow: string;
  title: string;
  titleAccent: string;
  lede: string;
  metaDescription: string;
  whatsappNote: string;
  instagramNote: string;
  emailNote: string;
  studioNote: string;
  formHeading: string;
  formNote: string;
  studioImageSrc: string;
  studioImageAlt: string;
  faqEyebrow: string;
  faqTitle: string;
  /** Also published as FAQPage structured data. */
  faqs: ContactFaq[];
};

/**
 * One section of a policy.
 *
 * `body` is paragraphs, `list` is bullets, and a section may have
 * both - paragraphs first, then the list. The shipped data had these
 * as a union, one or the other, which cannot survive being stored:
 * every item in a list is reconciled against the same shape, so a
 * section carrying `list` would be read as one carrying `body` and
 * lose its bullets. Carrying both fields with one usually empty is
 * the honest version of the same thing, and it also lets a section
 * introduce its bullets, which the union could not.
 */
export type PolicyBlock = {
  heading: string;
  body: string[];
  list: string[];
};

/**
 * One policy page.
 *
 * `slug` is NOT editable. /policies/shipping-returns is linked from
 * the footer, cited on the invoice and named in the breach runbook;
 * a slug someone could retype is a set of dead links and a reference
 * that no longer resolves. The three pages are fixed, their wording
 * is not.
 */
export type PolicyContent = {
  slug: string;
  title: string;
  summary: string;
  /** Shown as "Last updated". Free text, so "November 2025" works. */
  updated: string;
  blocks: PolicyBlock[];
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
  lookbook: LookbookContent;
  contact: ContactContent;
  policies: PolicyContent[];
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
  /* Taken from src/data/lookbook.ts rather than copied into
   * site.ts. That file is to the lookbook what products.ts is to the
   * catalogue: the starting set, not the live one. */
  lookbook: {
    ...lookbookIntro,
    credits: [...lookbookIntro.credits],
    looks: defaultLooks.map((look) => ({
      ...look,
      productSlug: look.productSlug ?? '',
    })),
    instagram: instagramPosts.map((post) => ({
      src: post.src,
      alt: post.alt,
      href: post.href ?? '',
    })),
  },
  contact: {
    ...site.contact,
    faqs: site.contact.faqs.map((item) => ({ ...item })),
  },
  /* From src/data/policies.ts, flattened: the shipped shape is a
   * union of "paragraphs" or "bullets", and a stored list cannot
   * carry a union - see PolicyBlock. */
  policies: defaultPolicies.map((policy) => ({
    slug: policy.slug,
    title: policy.title,
    summary: policy.summary,
    updated: policy.updated,
    blocks: policy.blocks.map((block) => ({
      heading: block.heading,
      body: 'body' in block ? [...block.body] : [],
      list: 'list' in block ? [...block.list] : [],
    })),
  })),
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
