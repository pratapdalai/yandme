'use server';

import crypto from 'node:crypto';
import { z } from 'zod';

import { db } from '@/db/client';
import { dataRequests } from '@/db/schema';
import { LIMITS, check, clientIp } from '@/lib/rate-limit';
import { firstError, optionalEmail, requiredEmail } from '@/lib/validation';
import { toE164Indian } from '@/lib/tax';

/* ==================================================================
 *  Privacy requests
 *  ------------------------------------------------------------------
 *  The public end of the DPDP rights route: see it, fix it, delete
 *  it, or complain about how it was handled.
 *
 *  This records the request; it does not act on it. Deletion is done
 *  by a person in the admin panel, because deciding what must be kept
 *  (a tax invoice) and what must go (a name and address) is a
 *  judgement, and an automated eraser pointed at an orders table is a
 *  way to lose records the law requires you to have.
 *
 *  No identity check here on purpose. Asking someone to prove who
 *  they are before you will even accept the request means collecting
 *  MORE personal data from them to process a privacy request, which
 *  is the wrong way round. Verification happens when the request is
 *  acted on, against the contact details already on the order.
 * ================================================================== */

export type RequestState = {
  error?: string;
  reference?: string;
};

const schema = z.object({
  kind: z.enum(['access', 'correction', 'erasure', 'grievance']),
  email: requiredEmail,
  name: z
    .string()
    .transform((v) => v.trim())
    .pipe(z.string().max(120)),
  phone: z
    .string()
    .transform((v) => v.trim())
    .refine(
      (v) => v === '' || toE164Indian(v) !== null,
      'That does not look like an Indian mobile number.',
    ),
  detail: z
    .string()
    .transform((v) => v.trim())
    .pipe(z.string().max(2000)),
  // Hidden field; only a bot fills it in.
  company: optionalEmail.optional(),
});

/** Short, unambiguous, and safe to read aloud over the phone. */
function reference(): string {
  const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  let out = '';
  for (const byte of crypto.randomBytes(8)) {
    out += alphabet[byte % alphabet.length];
  }
  return `DR-${out.slice(0, 4)}-${out.slice(4, 8)}`;
}

export async function submitPrivacyRequest(
  _previous: RequestState,
  formData: FormData,
): Promise<RequestState> {
  // Honeypot. Answer as though it worked.
  if (String(formData.get('company') ?? '').trim()) {
    return { reference: reference() };
  }

  const ip = await clientIp();
  const gate = await check({ bucket: `privacy:ip:${ip}`, ...LIMITS.contact });
  if (!gate.ok) {
    return {
      error:
        'That is a lot of requests. Please wait a few minutes, or email us instead.',
    };
  }

  const parsed = schema.safeParse({
    kind: String(formData.get('kind') ?? 'erasure'),
    email: String(formData.get('email') ?? ''),
    name: String(formData.get('name') ?? ''),
    phone: String(formData.get('phone') ?? ''),
    detail: String(formData.get('detail') ?? ''),
  });

  if (!parsed.success) {
    return { error: firstError(parsed.error) };
  }

  const ref = reference();

  try {
    await db.insert(dataRequests).values({
      reference: ref,
      kind: parsed.data.kind,
      email: parsed.data.email,
      name: parsed.data.name || null,
      phone: parsed.data.phone ? toE164Indian(parsed.data.phone) : null,
      detail: parsed.data.detail || null,
      status: 'received',
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  } catch {
    return {
      error:
        'We could not record that just now. Please email us and we will handle it by hand.',
    };
  }

  return { reference: ref };
}
