'use server';

import { revalidatePath } from 'next/cache';

import { getSessionUser } from '@/lib/admin-session';
import { can } from '@/lib/permissions';
import { saveSettings, type HomeContent } from '@/lib/settings';

import {
  IMAGE_PATH_NOTE,
  LINK_PATH_NOTE,
  isAllowedImagePath,
  isInternalPath,
} from '@/lib/editable-paths';

import { MAX_STORY_PARAGRAPHS } from './limits';

export type HomeState = { error?: string; ok?: string };

const text = (data: FormData, name: string, max: number) =>
  String(data.get(name) ?? '')
    .trim()
    .slice(0, max);

export async function saveHomeContent(
  _previous: HomeState,
  formData: FormData,
): Promise<HomeState> {
  const user = await getSessionUser();
  if (!user) return { error: 'Your session has expired. Sign in again.' };
  if (!can(user, 'team:manage')) {
    return { error: 'Only an owner can change the home page.' };
  }

  const heroImageSrc = text(formData, 'heroImageSrc', 255);
  const storyImageSrc = text(formData, 'storyImageSrc', 255);
  for (const path of [heroImageSrc, storyImageSrc]) {
    if (!isAllowedImagePath(path)) return { error: IMAGE_PATH_NOTE };
  }

  const heroPrimaryHref = text(formData, 'heroPrimaryHref', 255);
  const heroSecondaryHref = text(formData, 'heroSecondaryHref', 255);
  const storyLinkHref = text(formData, 'storyLinkHref', 255);
  for (const href of [heroPrimaryHref, heroSecondaryHref, storyLinkHref]) {
    if (!isInternalPath(href)) return { error: LINK_PATH_NOTE };
  }

  const storyParagraphs = String(formData.get('storyParagraphs') ?? '')
    .split('\n')
    .map((line) => line.trim().slice(0, 1200))
    .filter(Boolean)
    .slice(0, MAX_STORY_PARAGRAPHS);

  const home: HomeContent = {
    heroEdgeLabel: text(formData, 'heroEdgeLabel', 80),
    heroEyebrow: text(formData, 'heroEyebrow', 60),
    heroLineOne: text(formData, 'heroLineOne', 40),
    heroLineOneAccent: text(formData, 'heroLineOneAccent', 40),
    heroLineTwo: text(formData, 'heroLineTwo', 40),
    heroLineTwoAccent: text(formData, 'heroLineTwoAccent', 40),
    heroLede: text(formData, 'heroLede', 400),
    heroImageSrc,
    heroImageAlt: text(formData, 'heroImageAlt', 320),
    heroLookNumber: text(formData, 'heroLookNumber', 20),
    /* The separator at the end is what makes the seal's text read
     * continuously as it turns. Restored rather than rejected,
     * because losing it is a mistake nobody would make on purpose
     * and the result looks broken rather than wrong. */
    heroSealText: (() => {
      const raw = text(formData, 'heroSealText', 120);
      if (!raw) return '';
      return /[·•\-–—]\s*$/.test(raw) ? raw : `${raw} · `;
    })(),
    heroPrimaryLabel: text(formData, 'heroPrimaryLabel', 40),
    heroPrimaryHref,
    heroSecondaryLabel: text(formData, 'heroSecondaryLabel', 40),
    heroSecondaryHref,
    storyEyebrow: text(formData, 'storyEyebrow', 60),
    storyTitle: text(formData, 'storyTitle', 120),
    storyTitleAccent: text(formData, 'storyTitleAccent', 60),
    storyImageSrc,
    storyImageAlt: text(formData, 'storyImageAlt', 320),
    storyParagraphs,
    storyLinkLabel: text(formData, 'storyLinkLabel', 40),
    storyLinkHref,
  };

  try {
    await saveSettings({ home }, user.email);
  } catch (error) {
    console.error('[settings] saving the home page failed', error);
    return { error: 'Could not save that. Please try again.' };
  }

  revalidatePath('/');
  revalidatePath('/admin/settings/home');

  return { ok: 'Saved. The home page is updated.' };
}
