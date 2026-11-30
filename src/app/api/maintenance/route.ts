import { NextResponse } from 'next/server';

import { runMaintenance } from '@/lib/maintenance';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* ==================================================================
 *  Housekeeping endpoint
 *  ------------------------------------------------------------------
 *  Releases stock held by orders that were never paid for, deletes
 *  long-abandoned baskets and clears expired admin sessions.
 *
 *  The same work also runs opportunistically when an order is placed
 *  or the admin is opened, so the shop looks after itself even if this
 *  is never called. Pointing a cron at it just makes it prompt on a
 *  quiet day.
 *
 *  In hPanel -> Advanced -> Cron Jobs, hourly:
 *    curl -fsS -X POST https://yandm.in/api/maintenance \
 *      -H "x-maintenance-secret: $MAINTENANCE_SECRET"
 *
 *  Reuses REVALIDATE_SECRET if MAINTENANCE_SECRET is not set, so there
 *  is one fewer thing to configure. Without either, it refuses - an
 *  open endpoint that writes to the database is not something to leave
 *  lying around.
 * ================================================================== */

function secretMatches(given: string, expected: string): boolean {
  if (given.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < given.length; i += 1) {
    diff |= given.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  return diff === 0;
}

export async function POST(request: Request) {
  const expected =
    process.env.MAINTENANCE_SECRET || process.env.REVALIDATE_SECRET;

  if (!expected) {
    console.error('[maintenance] no MAINTENANCE_SECRET or REVALIDATE_SECRET set');
    return NextResponse.json(
      { ok: false, message: 'Maintenance is not configured.' },
      { status: 503 },
    );
  }

  const given =
    request.headers.get('x-maintenance-secret') ??
    new URL(request.url).searchParams.get('secret') ??
    '';

  if (!given || !secretMatches(given, expected)) {
    return NextResponse.json(
      { ok: false, message: 'Not authorised.' },
      { status: 401 },
    );
  }

  try {
    const result = await runMaintenance({ force: true });
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    console.error('[maintenance] failed', error);
    return NextResponse.json(
      { ok: false, message: 'Maintenance failed.' },
      { status: 500 },
    );
  }
}

export function GET() {
  return NextResponse.json(
    { ok: false, message: 'POST only.' },
    { status: 405, headers: { Allow: 'POST' } },
  );
}
