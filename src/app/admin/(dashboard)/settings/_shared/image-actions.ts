'use server';

import { getSessionUser } from '@/lib/admin-session';
import { can } from '@/lib/permissions';
import { storeImage } from '@/lib/uploads';

/* ==================================================================
 *  Uploading a photograph for an editable page
 *  ------------------------------------------------------------------
 *  One action for every settings page that has imagery - the story
 *  page, the home hero, the lookbook, contact. It stores a file and
 *  hands back the path; it does not save anything to the settings.
 *  The form drops the path into the field it belongs to and nothing
 *  is committed until that page is saved, which is also what makes it
 *  possible to change your mind.
 *
 *  Separate from saving the page on purpose. A photograph never has
 *  to travel alongside every word on the page, and a failed upload
 *  does not lose the text being edited beside it.
 * ================================================================== */

export type SettingsImageState = {
  error?: string;
  url?: string;
  /** Echoed back so a form with several fields knows which replied. */
  slot?: string;
  /* The stored file's own dimensions, AFTER the resize. A page that
   * reserves the right box before an image arrives keeps layout
   * shift at zero, and it can only do that if the numbers match the
   * file - which is why they are reported here rather than typed. */
  width?: number;
  height?: number;
};

export async function uploadSettingsImage(
  _previous: SettingsImageState,
  formData: FormData,
): Promise<SettingsImageState> {
  const user = await getSessionUser();
  if (!user) return { error: 'Your session has expired. Sign in again.' };
  if (!can(user, 'team:manage')) {
    return { error: 'Only an owner can change the site’s pages.' };
  }

  const slot = String(formData.get('slot') ?? '').slice(0, 40);
  const file = formData.get('image');

  if (!(file instanceof File) || file.size === 0) {
    return { error: 'Choose an image first.', slot };
  }

  try {
    /* The same pipeline product photographs go through: decoded and
     * re-encoded by sharp, which proves it is an image, strips the
     * EXIF a phone writes - including where it was taken - and
     * resizes it. The filename is random, never the uploader's. */
    const stored = await storeImage(file);
    return {
      url: stored.url,
      slot,
      width: stored.width,
      height: stored.height,
    };
  } catch (error) {
    console.error('[settings] image upload failed', error);
    return {
      error:
        error instanceof Error
          ? error.message
          : 'That file could not be read as an image.',
      slot,
    };
  }
}
