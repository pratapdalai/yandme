'use server';

import { revalidatePath } from 'next/cache';

import { getSessionUser } from '@/lib/admin-session';
import { can } from '@/lib/permissions';
import {
  saveSettings,
  type AboutContent,
  type AboutMilestone,
  type AboutPrinciple,
} from '@/lib/settings';
import { storeImage } from '@/lib/uploads';

import { MAX_MILESTONES, MAX_PARAGRAPHS, MAX_PRINCIPLES } from './limits';

/* ==================================================================
 *  Editing the story page
 *  ------------------------------------------------------------------
 *  Wording and photographs, nothing structural. Each field is capped
 *  at roughly the length the layout was drawn for - a heading of two
 *  thousand characters does not fail, it just makes a page nobody
 *  would want - and blank entries are dropped rather than stored,
 *  because an empty principle renders as a number with nothing
 *  beside it.
 * ================================================================== */

export type AboutState = { error?: string; ok?: string };

const text = (data: FormData, name: string, max: number) =>
  String(data.get(name) ?? '')
    .trim()
    .slice(0, max);

function lines(data: FormData, name: string, max: number, maxLength: number) {
  return String(data.get(name) ?? '')
    .split('\n')
    .map((line) => line.trim().slice(0, maxLength))
    .filter(Boolean)
    .slice(0, max);
}

export async function saveAboutContent(
  _previous: AboutState,
  formData: FormData,
): Promise<AboutState> {
  /* An action is a public endpoint, so the check is here and not in
   * the page that rendered the form. */
  const user = await getSessionUser();
  if (!user) return { error: 'Your session has expired. Sign in again.' };
  if (!can(user, 'team:manage')) {
    return { error: 'Only an owner can change the story page.' };
  }

  const title = text(formData, 'title', 120);
  if (!title) return { error: 'The page needs a heading.' };

  const paragraphs = lines(formData, 'paragraphs', MAX_PARAGRAPHS, 1200);
  if (paragraphs.length === 0) {
    return { error: 'Write at least one paragraph for the opening.' };
  }

  const principles: AboutPrinciple[] = [];
  for (let i = 0; i < MAX_PRINCIPLES; i += 1) {
    const heading = text(formData, `principleTitle${i}`, 80);
    const body = text(formData, `principleBody${i}`, 400);
    /* A heading with no body is still worth showing; a body with no
     * heading is an orphan, so the heading is what decides. */
    if (heading) principles.push({ title: heading, body });
  }

  const timeline: AboutMilestone[] = [];
  for (let i = 0; i < MAX_MILESTONES; i += 1) {
    const year = text(formData, `milestoneYear${i}`, 20);
    const entry = text(formData, `milestoneText${i}`, 300);
    if (year || entry) timeline.push({ year, text: entry });
  }

  /* Images are paths this form stored or a path already on the site.
   * Anything else is refused: the value goes straight into an <Image>
   * src, and an absolute URL there would both break the optimiser and
   * let a settings row point the page at someone else's server. */
  const portraitSrc = text(formData, 'portraitSrc', 255);
  const detailSrc = text(formData, 'detailSrc', 255);
  for (const path of [portraitSrc, detailSrc]) {
    if (path && !/^\/(images|uploads)\//.test(path)) {
      return {
        error:
          'A photograph has to be one uploaded here, or a path under /images/.',
      };
    }
  }

  const about: AboutContent = {
    eyebrow: text(formData, 'eyebrow', 60),
    title,
    titleAccent: text(formData, 'titleAccent', 60),
    lede: text(formData, 'lede', 400),
    metaDescription: text(formData, 'metaDescription', 320),
    portraitSrc,
    portraitAlt: text(formData, 'portraitAlt', 320),
    quote: text(formData, 'quote', 300),
    paragraphs,
    principlesEyebrow: text(formData, 'principlesEyebrow', 60),
    principlesTitle: text(formData, 'principlesTitle', 120),
    principlesAccent: text(formData, 'principlesAccent', 60),
    principles,
    detailSrc,
    detailAlt: text(formData, 'detailAlt', 320),
    timelineEyebrow: text(formData, 'timelineEyebrow', 60),
    timelineTitle: text(formData, 'timelineTitle', 120),
    timelineAccent: text(formData, 'timelineAccent', 60),
    timeline,
  };

  try {
    await saveSettings({ about }, user.email);
  } catch (error) {
    console.error('[settings] saving the story page failed', error);
    return { error: 'Could not save that. Please try again.' };
  }

  revalidatePath('/about');
  revalidatePath('/admin/settings/about');

  return { ok: 'Saved. The story page is updated.' };
}

export type AboutImageState = { error?: string; url?: string; slot?: string };

/**
 * Store one photograph for the story page and hand back its path.
 *
 * The same pipeline product photographs go through: decoded and
 * re-encoded by sharp, which proves it is an image, strips the EXIF a
 * phone writes - including where the photograph was taken - and
 * resizes it. The form drops the returned path into the field it
 * belongs to; nothing is saved until the page itself is saved.
 */
export async function uploadAboutImage(
  _previous: AboutImageState,
  formData: FormData,
): Promise<AboutImageState> {
  const user = await getSessionUser();
  if (!user) return { error: 'Your session has expired. Sign in again.' };
  if (!can(user, 'team:manage')) {
    return { error: 'Only an owner can change the story page.' };
  }

  const slot = text(formData, 'slot', 20);
  const file = formData.get('image');
  if (!(file instanceof File) || file.size === 0) {
    return { error: 'Choose an image first.', slot };
  }

  try {
    const stored = await storeImage(file);
    return { url: stored.url, slot };
  } catch (error) {
    console.error('[settings] story image upload failed', error);
    return {
      error:
        error instanceof Error
          ? error.message
          : 'That file could not be read as an image.',
      slot,
    };
  }
}
