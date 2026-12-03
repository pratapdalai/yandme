'use server';

import { revalidatePath } from 'next/cache';

import { getSessionUser } from '@/lib/admin-session';
import { IMAGE_PATH_NOTE, isAllowedImagePath } from '@/lib/editable-paths';
import { can } from '@/lib/permissions';
import {
  saveSettings,
  type ContactContent,
  type ContactFaq,
} from '@/lib/settings';

import { MAX_FAQS } from './limits';

export type ContactState = { error?: string; ok?: string };

const text = (data: FormData, name: string, max: number) =>
  String(data.get(name) ?? '')
    .trim()
    .slice(0, max);

export async function saveContactContent(
  _previous: ContactState,
  formData: FormData,
): Promise<ContactState> {
  const user = await getSessionUser();
  if (!user) return { error: 'Your session has expired. Sign in again.' };
  if (!can(user, 'team:manage')) {
    return { error: 'Only an owner can change the contact page.' };
  }

  const studioImageSrc = text(formData, 'studioImageSrc', 255);
  if (!isAllowedImagePath(studioImageSrc)) return { error: IMAGE_PATH_NOTE };

  const faqs: ContactFaq[] = [];
  for (let i = 0; i < MAX_FAQS; i += 1) {
    const question = text(formData, `faqQuestion${i}`, 200);
    const answer = text(formData, `faqAnswer${i}`, 1200);
    /* Both halves or neither. A question with no answer is published
     * as FAQPage structured data, which means Google can show it
     * under the search result with nothing underneath it. */
    if (question && answer) faqs.push({ question, answer });
  }

  const contact: ContactContent = {
    eyebrow: text(formData, 'eyebrow', 60),
    title: text(formData, 'title', 120),
    titleAccent: text(formData, 'titleAccent', 60),
    lede: text(formData, 'lede', 400),
    metaDescription: text(formData, 'metaDescription', 320),
    whatsappNote: text(formData, 'whatsappNote', 60),
    instagramNote: text(formData, 'instagramNote', 60),
    emailNote: text(formData, 'emailNote', 60),
    studioNote: text(formData, 'studioNote', 60),
    formHeading: text(formData, 'formHeading', 120),
    formNote: text(formData, 'formNote', 400),
    studioImageSrc,
    studioImageAlt: text(formData, 'studioImageAlt', 320),
    faqEyebrow: text(formData, 'faqEyebrow', 60),
    faqTitle: text(formData, 'faqTitle', 120),
    faqs,
  };

  try {
    await saveSettings({ contact }, user.email);
  } catch (error) {
    console.error('[settings] saving the contact page failed', error);
    return { error: 'Could not save that. Please try again.' };
  }

  revalidatePath('/contact');
  revalidatePath('/admin/settings/contact');

  return { ok: 'Saved. The contact page is updated.' };
}
