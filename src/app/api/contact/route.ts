import { NextResponse } from 'next/server';

import { site } from '@/config/site';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* ------------------------------------------------------------------ */
/*  A small in-memory rate limit                                      */
/*  Enough to stop a bot hammering the form. It resets whenever the    */
/*  Node process restarts, which is fine for a single-instance app.    */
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

export async function POST(request: Request) {
  if (rateLimited(clientKey(request))) {
    return NextResponse.json(
      {
        ok: false,
        message: `That is a lot of messages. Please try again shortly, or reach us on WhatsApp.`,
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

  // Honeypot: only a bot fills this in.
  if (clean(body.company)) {
    return NextResponse.json({ ok: true, message: 'Thank you.' });
  }

  const intent = body.intent === 'newsletter' ? 'newsletter' : 'enquiry';
  const email = clean(body.email);

  if (!EMAIL_RE.test(email)) {
    return NextResponse.json(
      { ok: false, message: 'That email address does not look right.' },
      { status: 400 },
    );
  }

  const submission = {
    intent,
    receivedAt: new Date().toISOString(),
    email,
    name: clean(body.name),
    phone: clean(body.phone),
    topic: clean(body.topic),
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

  /* ---------------------------------------------------------------- */
  /*  Delivery                                                        */
  /*  Set CONTACT_WEBHOOK_URL to a Formspree / Make / Zapier / n8n     */
  /*  endpoint and enquiries are forwarded there. Without it they are  */
  /*  written to the server log, which you can read in hPanel.         */
  /* ---------------------------------------------------------------- */

  const webhook = process.env.CONTACT_WEBHOOK_URL;

  if (webhook) {
    try {
      const forwarded = await fetch(webhook, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({ ...submission, source: site.url }),
        signal: AbortSignal.timeout(8000),
      });

      if (!forwarded.ok) {
        console.error(
          `[contact] webhook responded ${forwarded.status} for a ${intent}`,
        );
        return NextResponse.json(
          {
            ok: false,
            message: `We could not deliver that. Please message us on WhatsApp or email ${site.email}.`,
          },
          { status: 502 },
        );
      }
    } catch (error) {
      console.error('[contact] webhook failed', error);
      return NextResponse.json(
        {
          ok: false,
          message: `We could not deliver that. Please message us on WhatsApp or email ${site.email}.`,
        },
        { status: 502 },
      );
    }
  } else {
    // No webhook configured - make sure it is at least recoverable.
    console.info('[contact] new submission', JSON.stringify(submission));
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
