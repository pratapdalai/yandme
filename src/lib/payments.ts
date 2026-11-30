import 'server-only';

import { cache } from 'react';
import { eq } from 'drizzle-orm';

import { db } from '@/db/client';
import { settings as settingsTable } from '@/db/schema';
import { hasSecretsKey, mask, open, seal } from '@/lib/secret-box';

/* ==================================================================
 *  Razorpay credentials
 *  ------------------------------------------------------------------
 *  Three values, with three different sensitivities:
 *
 *    keyId          public. It is sent to the browser to open the
 *                   checkout, so it is stored as it is.
 *    keySecret      can authorise refunds and read every payment.
 *                   Encrypted at rest, never sent to the browser.
 *    webhookSecret  proves a webhook really came from Razorpay.
 *                   Encrypted at rest, never sent to the browser.
 *
 *  The environment wins over the database. A production deployment can
 *  therefore keep its live keys in hPanel, out of the database
 *  entirely, and nothing typed into the admin will override them.
 * ================================================================== */

const KEY_ID = 'razorpay.keyId';
const KEY_SECRET = 'razorpay.keySecret';
const WEBHOOK_SECRET = 'razorpay.webhookSecret';
const MODE = 'razorpay.mode';
const ENABLED = 'razorpay.enabled';

export type PaymentMode = 'test' | 'live';

/** Safe to render in the admin and to send to the browser. */
export type PaymentConfigPublic = {
  enabled: boolean;
  mode: PaymentMode;
  keyId: string;
  /** Masked - enough to recognise, not enough to use. */
  keySecretMasked: string;
  webhookSecretMasked: string;
  /** True when the value comes from the environment, not the database. */
  keyIdFromEnv: boolean;
  keySecretFromEnv: boolean;
  webhookSecretFromEnv: boolean;
  /** False when SECRETS_KEY is missing, so secrets cannot be stored. */
  canStoreSecrets: boolean;
  /** Everything needed to actually take a payment is present. */
  ready: boolean;
};

async function readRows() {
  const rows = await db
    .select({ key: settingsTable.settingKey, value: settingsTable.value })
    .from(settingsTable);
  const map = new Map<string, unknown>();
  for (const row of rows) map.set(row.key, row.value);
  return map;
}

const asString = (value: unknown): string =>
  typeof value === 'string' ? value : '';

/** Server-side only. Never return this to a browser. */
export const getPaymentSecrets = cache(
  async (): Promise<{
    keyId: string;
    keySecret: string | null;
    webhookSecret: string | null;
    mode: PaymentMode;
    enabled: boolean;
  }> => {
    let stored = new Map<string, unknown>();
    try {
      stored = await readRows();
    } catch (error) {
      console.error('[payments] could not read settings:', error);
    }

    const keyId = process.env.RAZORPAY_KEY_ID?.trim() || asString(stored.get(KEY_ID));

    const keySecret =
      process.env.RAZORPAY_KEY_SECRET?.trim() ||
      open(asString(stored.get(KEY_SECRET))) ||
      null;

    const webhookSecret =
      process.env.RAZORPAY_WEBHOOK_SECRET?.trim() ||
      open(asString(stored.get(WEBHOOK_SECRET))) ||
      null;

    const mode: PaymentMode =
      asString(stored.get(MODE)) === 'live' ? 'live' : 'test';

    const enabled = stored.get(ENABLED) === true;

    return { keyId, keySecret, webhookSecret, mode, enabled };
  },
);

/** What the admin screen is allowed to see. */
export async function getPaymentConfig(): Promise<PaymentConfigPublic> {
  const secrets = await getPaymentSecrets();

  const ready = Boolean(
    secrets.enabled && secrets.keyId && secrets.keySecret,
  );

  return {
    enabled: secrets.enabled,
    mode: secrets.mode,
    keyId: secrets.keyId,
    keySecretMasked: mask(secrets.keySecret),
    webhookSecretMasked: mask(secrets.webhookSecret),
    keyIdFromEnv: Boolean(process.env.RAZORPAY_KEY_ID?.trim()),
    keySecretFromEnv: Boolean(process.env.RAZORPAY_KEY_SECRET?.trim()),
    webhookSecretFromEnv: Boolean(process.env.RAZORPAY_WEBHOOK_SECRET?.trim()),
    canStoreSecrets: hasSecretsKey(),
    ready,
  };
}

/**
 * Save credentials. A blank secret means "leave the stored one alone",
 * so the admin form never has to round-trip a secret to the browser
 * just to save an unrelated field.
 */
export async function savePaymentConfig(
  input: {
    enabled?: boolean;
    mode?: PaymentMode;
    keyId?: string;
    keySecret?: string;
    webhookSecret?: string;
  },
  updatedBy: string,
): Promise<void> {
  const now = new Date();

  const put = async (key: string, value: unknown) => {
    await db
      .insert(settingsTable)
      .values({ settingKey: key, value, updatedAt: now, updatedBy })
      .onDuplicateKeyUpdate({ set: { value, updatedAt: now, updatedBy } });
  };

  if (input.enabled !== undefined) await put(ENABLED, input.enabled);
  if (input.mode) await put(MODE, input.mode);
  if (input.keyId !== undefined) await put(KEY_ID, input.keyId.trim());

  if (input.keySecret?.trim()) {
    await put(KEY_SECRET, seal(input.keySecret.trim()));
  }
  if (input.webhookSecret?.trim()) {
    await put(WEBHOOK_SECRET, seal(input.webhookSecret.trim()));
  }
}

/** Forget a stored secret, for rotation or for going back to env vars. */
export async function clearPaymentSecret(
  which: 'keySecret' | 'webhookSecret',
): Promise<void> {
  await db
    .delete(settingsTable)
    .where(
      eq(
        settingsTable.settingKey,
        which === 'keySecret' ? KEY_SECRET : WEBHOOK_SECRET,
      ),
    );
}
