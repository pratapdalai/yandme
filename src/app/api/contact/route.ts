import crypto from 'node:crypto';
import { NextResponse } from 'next/server';

import { site } from '@/config/site';
import { db } from '@/db/client';
import { enquiries, newsletterSubscribers } from '@/db/schema';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* ------------------------------------------------------------------ */
/*  A small in-memory rate limit                                      */
/*  Enough to stop a bot hammering the form. It resets whenever the    */
/*  Node process restarts - which on Hostinger is whenever the app has */
/*  been idle - so treat it as a speed bump, not a security control.   */
/* ------------------------------------------------------------------ */

const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 6;
const hits = new Map<string, number[]>();

function rateLimited(key: string): boolean {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((at) => now - at < WINDOW_MS);
  recent.push(now);
  hits.set(key, recent);

  // Keep the map from growing without bound.
  if (hits.size > 500) {
    for (const [existing, times] of hits) {
      if (!times.some((at) => now - at < WINDOW_MS)) hits.delete(existing);
    }
  }

  return recent.length > MAX_PER_WINDOW;
}

function clientKey(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0]?.trim() ?? 'unknown';
  return request.headers.get('x-real-ip') ?? 'unknown';
}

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

export async function POST(request: Request) {
  if (rateLimited(clientKey(request))) {
    return NextResponse.json(
      {
        ok: false,
        message:
          'That is a lot of messages. Please try again shortly, or reach us on WhatsApp.',
      },
      { status: 429 },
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
  const email = clean(body.email).toLowerCase();

  if (!EMAIL_RE.test(email) || email.length > 255) {
    return NextResponse.json(
      { ok: false, message: 'That email address does not look right.' },
      { status: 400 },
    );
  }

  const submission: Submission = {
    intent,
    receivedAt: new Date().toISOString(),
    email,
    // Trimmed to the column widths, so a long paste cannot fail the insert.
    name: clean(body.name).slice(0, 120),
    phone: clean(body.phone).slice(0, 32),
    topic: clean(body.topic).slice(0, 120),
    message: clean(body.message),
  };

  if (intent === 'enquiry') {
    if (submission.name.length < 2) {
      return NextResponse.json(
        { ok: false, message: 'Please tell us your name.' },
        { status: 400 },
      );
    }
    if (submission.message.length < 10) {
      return NextResponse.json(
        { ok: false, message: 'Please add a little more detail.' },
        { status: 400 },
      );
    }
  }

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

  return NextResponse.json({
    ok: true,
    message:
      intent === 'newsletter'
        ? 'You are on the list. We will write when the next pieces land.'
        : 'Your message is with us. We reply to everything within one working day.',
  });
}

export function GET() {
  return NextResponse.json(
    { ok: false, message: 'POST only.' },
    { status: 405, headers: { Allow: 'POST' } },
  );
}
