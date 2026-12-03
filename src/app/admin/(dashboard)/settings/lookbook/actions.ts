'use server';

import { revalidatePath } from 'next/cache';

import { getSessionUser } from '@/lib/admin-session';
import { IMAGE_PATH_NOTE, isAllowedImagePath } from '@/lib/editable-paths';
import { can } from '@/lib/permissions';
import {
  saveSettings,
  type InstagramTile,
  type LookbookContent,
  type LookbookPlate,
} from '@/lib/settings';

import { MAX_CREDITS, MAX_PLATES, MAX_TILES } from './limits';

export type LookbookState = { error?: string; ok?: string };

const text = (data: FormData, name: string, max: number) =>
  String(data.get(name) ?? '')
    .trim()
    .slice(0, max);

/** A dimension the form reported back from an upload. */
const dimension = (data: FormData, name: string) => {
  const raw = Number(String(data.get(name) ?? '').trim());
  return Number.isInteger(raw) && raw > 0 && raw <= 20000 ? raw : 0;
};

export async function saveLookbook(
  _previous: LookbookState,
  formData: FormData,
): Promise<LookbookState> {
  const user = await getSessionUser();
  if (!user) return { error: 'Your session has expired. Sign in again.' };
  if (!can(user, 'team:manage')) {
    return { error: 'Only an owner can change the lookbook.' };
  }

  const coverSrc = text(formData, 'coverSrc', 255);
  if (!isAllowedImagePath(coverSrc)) return { error: IMAGE_PATH_NOTE };

  const credits = String(formData.get('credits') ?? '')
    .split('\n')
    .map((line) => line.trim().slice(0, 120))
    .filter(Boolean)
    .slice(0, MAX_CREDITS);

  const looks: LookbookPlate[] = [];
  for (let i = 0; i < MAX_PLATES; i += 1) {
    const src = text(formData, `plate${i}Src`, 255);
    const title = text(formData, `plate${i}Title`, 80);
    /* A plate with no photograph is nothing to show. The title alone
     * would render as a caption over an empty box. */
    if (!src) continue;
    if (!isAllowedImagePath(src)) return { error: IMAGE_PATH_NOTE };

    looks.push({
      /* Numbered by position rather than stored, so deleting the
       * third plate does not leave the page reading 01, 02, 04. */
      id: String(looks.length + 1).padStart(2, '0'),
      title,
      caption: text(formData, `plate${i}Caption`, 300),
      src,
      alt: text(formData, `plate${i}Alt`, 320),
      width: dimension(formData, `plate${i}Width`),
      height: dimension(formData, `plate${i}Height`),
      productSlug: text(formData, `plate${i}Slug`, 160),
    });
  }

  if (looks.length === 0) {
    return { error: 'The lookbook needs at least one plate with a photograph.' };
  }

  const instagram: InstagramTile[] = [];
  for (let i = 0; i < MAX_TILES; i += 1) {
    const src = text(formData, `tile${i}Src`, 255);
    if (!src) continue;
    if (!isAllowedImagePath(src)) return { error: IMAGE_PATH_NOTE };

    instagram.push({
      src,
      alt: text(formData, `tile${i}Alt`, 320),
      /* A real Instagram post is on instagram.com, so unlike every
       * other link in the settings this one is allowed to leave the
       * site - and is therefore held to that one host rather than to
       * "starts with a slash". Blank falls back to the shop's own
       * profile, which is what the strip did before. */
      href: (() => {
        const raw = text(formData, `tile${i}Href`, 255);
        if (!raw) return '';
        try {
          const url = new URL(raw);
          const ok =
            url.protocol === 'https:' &&
            /(^|\.)instagram\.com$/.test(url.hostname);
          return ok ? url.toString() : '';
        } catch {
          return '';
        }
      })(),
    });
  }

  const lookbook: LookbookContent = {
    season: text(formData, 'season', 60),
    title: text(formData, 'title', 120),
    coverSrc,
    coverAlt: text(formData, 'coverAlt', 320),
    standfirst: text(formData, 'standfirst', 800),
    credits,
    looks,
    instagram,
  };

  try {
    await saveSettings({ lookbook }, user.email);
  } catch (error) {
    console.error('[settings] saving the lookbook failed', error);
    return { error: 'Could not save that. Please try again.' };
  }

  revalidatePath('/lookbook');
  revalidatePath('/');
  revalidatePath('/shop');
  revalidatePath('/admin/settings/lookbook');

  return { ok: 'Saved. The lookbook is updated.' };
}
