'use server';

import { revalidatePath } from 'next/cache';

import { getSessionUser } from '@/lib/admin-session';
import { can } from '@/lib/permissions';
import {
  clearPaymentSecret,
  savePaymentConfig,
  type PaymentMode,
} from '@/lib/payments';
import { hasSecretsKey } from '@/lib/secret-box';
import { saveSettings, type SiteSettings, type TrustPoint } from '@/lib/settings';
import { INDIAN_STATES } from '@/lib/tax';

export type SettingsState = { error?: string; ok?: string };

const text = (data: FormData, name: string, max = 500) =>
  String(data.get(name) ?? '').trim().slice(0, max);

/** Every page reads settings, so a change has to refresh all of them. */
function revalidateEverything() {
  revalidatePath('/', 'layout');
  revalidatePath('/shop');
  revalidatePath('/contact');
  revalidatePath('/admin/settings');
}

export async function saveSiteSettings(
  _previous: SettingsState,
  formData: FormData,
): Promise<SettingsState> {
  const user = await getSessionUser();
  if (!user) return { error: 'Your session has expired. Sign in again.' };
  if (!can(user, 'team:manage')) {
    return { error: 'Only an owner can change site settings.' };
  }

  const brandName = text(formData, 'brandName', 60);
  const email = text(formData, 'email', 255);
  const whatsappNumber = text(formData, 'whatsappNumber', 20).replace(/\D/g, '');
  const instagramHandle = text(formData, 'instagramHandle', 60).replace(/^@/, '');
  const sellerState = text(formData, 'sellerState', 60);

  if (brandName.length < 1) return { error: 'The brand name cannot be empty.' };
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return { error: 'That email address does not look right.' };
  }
  /* Country code first, digits only - a wa.me link built from anything
   * else silently goes nowhere, which is the worst kind of broken. */
  if (!/^\d{10,15}$/.test(whatsappNumber)) {
    return {
      error:
        'The WhatsApp number must be country code first and digits only, e.g. 919876543210.',
    };
  }
  if (sellerState && !INDIAN_STATES.includes(sellerState as never)) {
    return { error: 'Choose a state from the list.' };
  }

  const rupeesToPaise = (value: string): number | null => {
    const cleaned = value.replace(/[,\s₹]/g, '');
    if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
    return Math.round(Number(cleaned) * 100);
  };

  const freeShipping = rupeesToPaise(text(formData, 'freeShipping', 12));
  const flatShipping = rupeesToPaise(text(formData, 'flatShipping', 12));
  if (freeShipping === null || flatShipping === null) {
    return { error: 'Shipping amounts must be numbers in rupees.' };
  }

  const announcements = text(formData, 'announcements', 2000)
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 6);

  const trustPoints: TrustPoint[] = [];
  for (let i = 0; i < 4; i += 1) {
    const title = text(formData, `trustTitle${i}`, 80);
    const body = text(formData, `trustBody${i}`, 160);
    const icon = text(formData, `trustIcon${i}`, 20) || 'shield';
    if (title) trustPoints.push({ icon, title, body });
  }

  const patch: Partial<SiteSettings> = {
    brandName,
    tagline: text(formData, 'tagline', 160),
    description: text(formData, 'description', 500),
    whatsappNumber,
    whatsappDisplay: text(formData, 'whatsappDisplay', 40),
    instagramHandle,
    email,
    location: text(formData, 'location', 160),
    announcements,
    trustPoints,
    freeShippingThresholdPaise: freeShipping,
    shippingFlatPaise: flatShipping,
    sellerState,
    gstin: text(formData, 'gstin', 20).toUpperCase(),
  };

  try {
    await saveSettings(patch, user.email);
  } catch (error) {
    console.error('[settings] save failed', error);
    return { error: 'Could not save those settings. Please try again.' };
  }

  revalidateEverything();
  return { ok: 'Saved. The site is updated.' };
}

export async function savePayments(
  _previous: SettingsState,
  formData: FormData,
): Promise<SettingsState> {
  const user = await getSessionUser();
  if (!user) return { error: 'Your session has expired. Sign in again.' };
  if (!can(user, 'team:manage')) {
    return { error: 'Only an owner can change payment settings.' };
  }

  const enabled = formData.get('enabled') === 'on';
  const mode: PaymentMode = formData.get('mode') === 'live' ? 'live' : 'test';
  const keyId = text(formData, 'keyId', 80);
  const keySecret = text(formData, 'keySecret', 120);
  const webhookSecret = text(formData, 'webhookSecret', 120);

  if ((keySecret || webhookSecret) && !hasSecretsKey()) {
    return {
      error:
        'SECRETS_KEY is not set, so a payment secret cannot be stored safely. ' +
        'Add it to the environment first, or set the Razorpay keys as ' +
        'environment variables instead.',
    };
  }

  if (keyId && !/^rzp_(test|live)_[A-Za-z0-9]+$/.test(keyId)) {
    return {
      error: 'A Razorpay key id looks like rzp_test_xxxxxxxx or rzp_live_xxxxxxxx.',
    };
  }
  if (enabled && !keyId) {
    return { error: 'Add the key id before switching payments on.' };
  }
  if (mode === 'live' && keyId.startsWith('rzp_test_')) {
    return { error: 'That is a test key id, but the mode is set to live.' };
  }

  try {
    await savePaymentConfig(
      { enabled, mode, keyId, keySecret, webhookSecret },
      user.email,
    );
  } catch (error) {
    console.error('[settings] payment save failed', error);
    return { error: 'Could not save those credentials. Please try again.' };
  }

  revalidateEverything();
  return {
    ok:
      keySecret || webhookSecret
        ? 'Saved. Secrets are encrypted before they are stored.'
        : 'Saved.',
  };
}

export async function forgetPaymentSecret(formData: FormData): Promise<void> {
  const user = await getSessionUser();
  if (!user || !can(user, 'team:manage')) return;

  const which = String(formData.get('which'));
  if (which !== 'keySecret' && which !== 'webhookSecret') return;

  await clearPaymentSecret(which);
  revalidatePath('/admin/settings');
}
