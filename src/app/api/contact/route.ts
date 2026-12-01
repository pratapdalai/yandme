import crypto from 'node:crypto';
import { NextResponse } from 'next/server';

import { site } from '@/config/site';
import { db } from '@/db/client';
import { enquiries, newsletterSubscribers } from '@/db/schema';
import { LIMITS, check, clientIp } from '@/lib/rate-limit';
import {
  contactSchema,
  firstError,
  newsletterSchema,
} from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* ------------------------------------------------------------------ */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAX_LEN = 4000;

type Payload = {
  intent?: string;
  name?: string;
  email?: string;
  phone?: string;
  topic?: string;
  message?: string;
  company?: string;
};

const clean = (value: unknown): string =>
  typeof value === 'string' ? value.trim().slice(0, MAX_LEN) : '';

type Submission = {
  intent: 'enquiry' | 'newsletter';
  receivedAt: string;
  email: string;
  name: string;
  phone: string;
  topic: string;
  message: string;
};

/** Persist. Returns false rather than throwing - the caller decides. */
async function store(submission: Submission): Promise<boolean> {
  try {
    if (submission.intent === 'newsletter') {
      const now = new Date();
      await db
        .insert(newsletterSubscribers)
        .values({
          email: submission.email,
          token: crypto.randomBytes(24).toString('hex'),
          status: 'subscribed',
          optInLevel: 'single_opt_in',
          source: 'footer',
          consentUpdatedAt: now,
          createdAt: now,
          updatedAt: now,
        })
        // Re-subscribing someone who had opted out is a consent change,
        // not a new row - and the unique email index would reject it.
        .onDuplicateKeyUpdate({
          set: {
            status: 'subscribed',
            unsubscribedAt: null,
            consentUpdatedAt: now,
            updatedAt: now,
          },
        });
      return true;
    }

    await db.insert(enquiries).values({
      name: submission.name,
      email: submission.email,
      phone: submission.phone || null,
      topic: submission.topic || null,
      message: submission.message,
      source: 'contact_form',
      status: 'new',
      createdAt: new Date(),
    });
    return true;
  } catch (error) {
    console.error('[contact] database write failed', error);
    return false;
  }
}

/** Optional onward notification. 'skipped' when no webhook is configured. */
async function notify(
  submission: Submission,
): Promise<'ok' | 'failed' | 'skipped'> {
  const webhook = process.env.CONTACT_WEBHOOK_URL;
  if (!webhook) return 'skipped';

  try {
    const response = await fetch(webhook, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ ...submission, source: site.url }),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) {
      console.error(`[contact] webhook responded ${response.status}`);
      return 'failed';
    }
    return 'ok';
  } catch (error) {
    console.error('[contact] webhook failed', error);
    return 'failed';
  }
}

/** Rough ceiling on the request body, before we try to parse it. */
const MAX_BODY_BYTES = 16 * 1024;

export async function POST(request: Request) {
  /* Only JSON. A form post or a text/plain body here is either a bug
   * or someone probing, and refusing early costs nothing. */
  const contentType = request.headers.get('content-type') ?? '';
  if (!contentType.toLowerCase().includes('application/json')) {
    return NextResponse.json(
      { ok: false, message: 'We could not read that request.' },
      { status: 415 },
    );
  }

  const declaredLength = Number(request.headers.get('content-length') ?? 0);
  if (declaredLength > MAX_BODY_BYTES) {
    return NextResponse.json(
      { ok: false, message: 'That message is too long.' },
      { status: 413 },
    );
  }

  /* Counted in the database, so the limit survives a restart and is
   * shared by every instance. Fails open: if the counter is
   * unavailable we would rather take a duplicate enquiry than turn a
   * real customer away. */
  const ip = await clientIp();
  const gate = await check({ bucket: `contact:ip:${ip}`, ...LIMITS.contact });
  if (!gate.ok) {
    return NextResponse.json(
      {
        ok: false,
        message:
          'That is a lot of messages. Please try again shortly, or reach us on WhatsApp.',
      },
      {
        status: 429,
        headers: { 'Retry-After': String(gate.retryAfter) },
      },
    );
  }

  let body: Payload;
  try {
    body = (await request.json()) as Payload;
  } catch {
    return NextResponse.json(
      { ok: false, message: 'We could not read that request.' },
      { status: 400 },
    );
  }

  // Honeypot: only a bot fills this in. Answer as if it worked.
  if (clean(body.company)) {
    return NextResponse.json({ ok: true, message: 'Thank you.' });
  }

  const intent = body.intent === 'newsletter' ? 'newsletter' : 'enquiry';

  /* Two shapes behind one endpoint, so two schemas. The newsletter
   * needs only an address; an enquiry needs a name and something to
   * read. Both are validated here on the server - whatever the
   * browser was told to require is a courtesy, not a rule, because
   * anyone can post this with curl. */
  if (intent === 'newsletter') {
    const parsed = newsletterSchema.safeParse({ email: body.email ?? '' });
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, message: firstError(parsed.error) },
        { status: 400 },
      );
    }

    const submission: Submission = {
      intent,
      receivedAt: new Date().toISOString(),
      email: parsed.data.email,
      name: '',
      phone: '',
      topic: '',
      message: '',
    };

    const [stored, notified] = await Promise.all([
      store(submission),
      notify(submission),
    ]);
    if (!stored && notified !== 'ok') {
      console.error('[contact] newsletter signup went nowhere');
      return NextResponse.json(
        {
          ok: false,
          message:
            'We could not save that just now. Please try again, or message us on WhatsApp.',
        },
        { status: 500 },
      );
    }
    return NextResponse.json({
      ok: true,
      message: "You're on the list.",
    });
  }

  const parsed = contactSchema.safeParse({
    name: body.name ?? '',
    email: body.email ?? '',
    phone: body.phone ?? '',
    topic: body.topic ?? '',
    message: body.message ?? '',
  });
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, message: firstError(parsed.error) },
      { status: 400 },
    );
  }

  const submission: Submission = {
    intent,
    receivedAt: new Date().toISOString(),
    email: parsed.data.email,
    name: parsed.data.name,
    phone: parsed.data.phone,
    topic: parsed.data.topic,
    message: parsed.data.message,
  };

  const [stored, notified] = await Promise.all([
    store(submission),
    notify(submission),
  ]);

  // Only claim we received it if it landed somewhere we can retrieve it.
  if (!stored && notified !== 'ok') {
    console.error(
      '[contact] UNDELIVERED SUBMISSION',
      JSON.stringify(submission),
    );
    return NextResponse.json(
      {
        ok: false,
        message: `We could not save that. Please message us on WhatsApp or email ${site.email}.`,
      },
      { status: 502 },
    );
  }

  // Newsletter signups returned above; only enquiries reach this far.
  return NextResponse.json({
    ok: true,
    message:
      'Your message is with us. We reply to everything within one working day.',
  });
}

export function GET() {
  return NextResponse.json(
    { ok: false, message: 'POST only.' },
    { status: 405, headers: { Allow: 'POST' } },
  );
}
