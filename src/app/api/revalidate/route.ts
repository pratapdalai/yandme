import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* ==================================================================
 *  On-demand revalidation
 *  ------------------------------------------------------------------
 *  Product pages are statically rendered and refreshed on a timer.
 *  This endpoint rebuilds one immediately, so an edit in the admin
 *  area shows up straight away instead of up to five minutes later.
 *
 *    POST /api/revalidate
 *    { "secret": "...", "paths": ["/product/fiorella-wrap-dress"] }
 *
 *  Set REVALIDATE_SECRET in the environment. Without it the endpoint
 *  refuses every request rather than defaulting to open - an open
 *  revalidation endpoint is a free way for anyone to make your server
 *  rebuild pages all day.
 * ================================================================== */

/** Compare in constant time so the secret cannot be guessed by timing. */
function secretMatches(given: string, expected: string): boolean {
  if (given.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < given.length; i += 1) {
    diff |= given.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  return diff === 0;
}

const ALWAYS = ['/', '/shop', '/sitemap.xml'];

export async function POST(request: Request) {
  const expected = process.env.REVALIDATE_SECRET;
  if (!expected) {
    console.error('[revalidate] REVALIDATE_SECRET is not set');
    return NextResponse.json(
      { ok: false, message: 'Revalidation is not configured.' },
      { status: 503 },
    );
  }

  let body: { secret?: string; paths?: unknown };
  try {
    body = (await request.json()) as { secret?: string; paths?: unknown };
  } catch {
    return NextResponse.json(
      { ok: false, message: 'Invalid request body.' },
      { status: 400 },
    );
  }

  const given =
    typeof body.secret === 'string'
      ? body.secret
      : (request.headers.get('x-revalidate-secret') ?? '');

  if (!given || !secretMatches(given, expected)) {
    // Deliberately vague: do not tell a prober whether the path existed.
    return NextResponse.json(
      { ok: false, message: 'Not authorised.' },
      { status: 401 },
    );
  }

  const requested = Array.isArray(body.paths)
    ? body.paths.filter(
        (path): path is string =>
          typeof path === 'string' && path.startsWith('/') && path.length < 256,
      )
    : [];

  const paths = [...new Set([...ALWAYS, ...requested])];
  for (const path of paths) revalidatePath(path);

  return NextResponse.json({
    ok: true,
    revalidated: paths,
    at: new Date().toISOString(),
  });
}

export function GET() {
  return NextResponse.json(
    { ok: false, message: 'POST only.' },
    { status: 405, headers: { Allow: 'POST' } },
  );
}
