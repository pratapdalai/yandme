import { z } from 'zod';

import { INDIAN_STATES, isValidPincode, toE164Indian } from '@/lib/tax';

/* ==================================================================
 *  Input schemas
 *  ------------------------------------------------------------------
 *  Every field a visitor can send, described once.
 *
 *  Two reasons this is a file rather than checks scattered through
 *  the actions that need them:
 *
 *  1. The browser's validation is a courtesy, not a control. Anyone
 *     can post this form with curl. Whatever the server accepts IS
 *     the rule, so the rule should be written down in one place where
 *     it can be read and tested.
 *
 *  2. The mobile app will post the same orders to a JSON API. Sharing
 *     these schemas means the app and the website cannot drift into
 *     accepting different things - which is how one of them ends up
 *     with the looser rules.
 *
 *  Messages are written for the customer, not the developer: they say
 *  what to do rather than what failed, and never echo the input back.
 * ================================================================== */

/** Trim, then cap. Order matters: "   " should become empty, not pass. */
const trimmed = (max: number) =>
  z
    .string()
    .transform((value) => value.trim())
    .pipe(z.string().max(max));

/* ------------------------------------------------------------------
 *  Indian specifics
 * ------------------------------------------------------------------ */

/**
 * An Indian mobile number in any shape a person might type it:
 * "98765 43210", "+91 98765 43210", "098765-43210".
 *
 * Normalised to E.164 ("919876543210") so stored numbers are
 * comparable and wa.me links always work. Landlines are rejected on
 * purpose: the whole order flow is confirmed over WhatsApp.
 */
export const indianMobile = z
  .string()
  .transform((value) => toE164Indian(value.trim()))
  .refine(
    (value): value is string => value !== null,
    'That does not look like an Indian mobile number. It should be 10 digits starting with 6, 7, 8 or 9.',
  );

export const indianPincode = z
  .string()
  .transform((value) => value.trim())
  .refine(isValidPincode, 'A PIN code is six digits and cannot start with zero.');

export const indianState = z.enum(
  INDIAN_STATES as unknown as [string, ...string[]],
  { error: 'Please choose your state.' },
);

/* An email that is allowed to be absent. Checkout does not require
 * one; the newsletter obviously does. */
export const optionalEmail = z
  .string()
  .transform((value) => value.trim().toLowerCase())
  .refine(
    (value) => value === '' || z.string().email().safeParse(value).success,
    'That email address does not look right.',
  )
  .refine((value) => value.length <= 255, 'That email address is too long.');

export const requiredEmail = z
  .string()
  .transform((value) => value.trim().toLowerCase())
  .pipe(z.string().email('That email address does not look right.').max(255));

/* ------------------------------------------------------------------
 *  Forms
 * ------------------------------------------------------------------ */

export const checkoutSchema = z.object({
  fullName: trimmed(120).pipe(
    z.string().min(2, 'Please give us your full name.'),
  ),
  phone: indianMobile,
  email: optionalEmail,
  line1: trimmed(240).pipe(
    z.string().min(4, 'Please give us a street address.'),
  ),
  line2: trimmed(240),
  city: trimmed(120).pipe(z.string().min(2, 'Please give us a city.')),
  state: indianState,
  pincode: indianPincode,
  note: trimmed(1000),
  /* Optional so an older cached page, or a browser with crypto
   * disabled, can still place an order. Without one the double-submit
   * guard simply does not apply to that request. */
  idempotencyKey: trimmed(64).optional(),
});

export type CheckoutInput = z.infer<typeof checkoutSchema>;

export const contactSchema = z.object({
  name: trimmed(120).pipe(z.string().min(2, 'Please give us your name.')),
  email: requiredEmail,
  /* Optional here, unlike checkout: someone asking a question should
   * not have to hand over a phone number to do it. */
  phone: z
    .string()
    .transform((value) => value.trim())
    .refine(
      (value) => value === '' || toE164Indian(value) !== null,
      'That does not look like an Indian mobile number.',
    ),
  topic: trimmed(80),
  message: trimmed(4000).pipe(
    z.string().min(10, 'Please tell us a little more.'),
  ),
});

export const newsletterSchema = z.object({
  email: requiredEmail,
});

export const loginSchema = z.object({
  email: trimmed(255).pipe(z.string().min(3)),
  password: z.string().min(1).max(512),
  next: trimmed(512),
});

/* ------------------------------------------------------------------
 *  Helpers
 * ------------------------------------------------------------------ */

/**
 * The first error message from a failed parse, ready to show someone.
 *
 * One message rather than a list, because these forms show a single
 * line above the submit button. Field-level errors would be better
 * and are a later job; what matters now is that the message is the
 * one zod produced, not a generic "invalid input".
 */
export function firstError(error: z.ZodError): string {
  return (
    error.issues[0]?.message ?? 'Something in that form did not look right.'
  );
}

/** FormData to a plain object, so a schema can parse it. */
export function formObject(formData: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === 'string') out[key] = value;
  }
  return out;
}
