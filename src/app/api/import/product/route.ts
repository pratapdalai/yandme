import { eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';

import { db } from '@/db/client';
import { categories, products } from '@/db/schema';
import {
  SIZES,
  categoryCode,
  isSizeName,
  slugifyHandle,
  suggestSku,
} from '@/lib/product-authoring';
import { createProductRecord } from '@/lib/product-create';
import { LIMITS, check, clientIp } from '@/lib/rate-limit';
import { secretMatches } from '@/lib/secret-compare';
import { MIN_SECRET_LENGTH } from '../photo/limits';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* ==================================================================
 *  Staging a piece from outside the admin
 *  ------------------------------------------------------------------
 *    POST /api/import/product
 *    Authorization: Bearer $IMPORT_SECRET
 *    { "title": "...", "category": "dresses", "priceRupees": 4290,
 *      "sizes": ["S","M","L"], "summary": "...", "description": "...",
 *      "details": [...], "care": [...], "colour": "..." }
 *
 *  Same secret, same rate limit and the same off-by-default as
 *  /api/import/photo - see the long note there for why a bearer token
 *  guarding a write endpoint is a door you open for an afternoon.
 *
 *  ALWAYS DRAFT. The status is not taken from the request; it is set
 *  here and cannot be overridden. That is the whole safety argument
 *  for letting an automated caller create products at all: a draft is
 *  invisible to customers - every storefront query filters on
 *  status = 'active' - so nothing created here can be seen, priced at,
 *  or ordered by a real person. Publishing stays a decision a human
 *  makes in the admin, looking at the piece.
 *
 *  Which also means a stolen secret cannot put anything in front of a
 *  customer. The worst it achieves is clutter in the admin list.
 *
 *  The heavy lifting is createProductRecord(), the same transaction
 *  across eight tables the admin's own form uses. Writing those rows
 *  by hand - or worse, as SQL with ids remapped between a local
 *  database and production - is how a catalogue ends up with variants
 *  pointing at the wrong inventory.
 * ================================================================== */

type Body = {
  title?: unknown;
  handle?: unknown;
  sku?: unknown;
  category?: unknown;
  priceRupees?: unknown;
  sizes?: unknown;
  openingStock?: unknown;
  summary?: unknown;
  description?: unknown;
  colour?: unknown;
  fabric?: unknown;
  details?: unknown;
  care?: unknown;
};

const str = (value: unknown, max: number): string | null => {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : null;
};

const lines = (value: unknown, max = 12): string[] =>
  Array.isArray(value)
    ? value
        .filter((entry): entry is string => typeof entry === 'string')
        .map((entry) => entry.trim())
        .filter(Boolean)
        .slice(0, max)
        .map((entry) => entry.slice(0, 200))
    : [];

export async function POST(request: Request) {
  const expected = process.env.IMPORT_SECRET;
  if (expected && expected.trim().length < MIN_SECRET_LENGTH) {
    return NextResponse.json(
      {
        ok: false,
        message: `IMPORT_SECRET must be at least ${MIN_SECRET_LENGTH} characters.`,
      },
      { status: 503 },
    );
  }
  if (!expected) {
    return NextResponse.json(
      {
        ok: false,
        message:
          'Catalogue import is not enabled. Set IMPORT_SECRET to open it, ' +
          'and clear it again when the import is done.',
      },
      { status: 503 },
    );
  }

  const ip = await clientIp();
  const allowed = await check({
    bucket: `product-import:ip:${ip}`,
    ...LIMITS.photoImport,
    failClosed: true,
  });
  if (!allowed.ok) {
    return NextResponse.json(
      { ok: false, message: 'Too many requests.' },
      { status: 429, headers: { 'Retry-After': String(allowed.retryAfter) } },
    );
  }

  const header = request.headers.get('authorization') ?? '';
  const bearer = header.startsWith('Bearer ') ? header.slice(7) : '';
  const given = bearer || (request.headers.get('x-import-secret') ?? '');
  if (!given || !secretMatches(given, expected)) {
    return NextResponse.json(
      { ok: false, message: 'Not authorised.' },
      { status: 401 },
    );
  }

  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return NextResponse.json(
      { ok: false, message: 'Expected a JSON body.' },
      { status: 400 },
    );
  }

  const title = str(body.title, 200);
  if (!title) {
    return NextResponse.json(
      { ok: false, message: 'title is required.' },
      { status: 400 },
    );
  }

  const categorySlug = str(body.category, 60);
  if (!categorySlug) {
    return NextResponse.json(
      { ok: false, message: 'category is required.' },
      { status: 400 },
    );
  }

  const categoryRows = await db
    .select({ id: categories.id, slug: categories.slug })
    .from(categories)
    .where(eq(categories.slug, categorySlug))
    .limit(1);
  const category = categoryRows[0];
  if (!category) {
    return NextResponse.json(
      { ok: false, message: `No category with the slug "${categorySlug}".` },
      { status: 404 },
    );
  }

  /* Rupees in, paise stored. Accepted as rupees because that is what a
   * person types and what the admin form takes; the conversion belongs
   * at the boundary, once, as it does there. */
  const rupees = Number(body.priceRupees);
  if (!Number.isFinite(rupees) || rupees <= 0 || rupees > 10_000_000) {
    return NextResponse.json(
      { ok: false, message: 'priceRupees must be a positive number.' },
      { status: 400 },
    );
  }
  const pricePaise = Math.round(rupees * 100);

  const sizes = Array.isArray(body.sizes)
    ? body.sizes.filter(
        (size): size is string => typeof size === 'string' && isSizeName(size),
      )
    : [];
  if (sizes.length === 0) {
    return NextResponse.json(
      {
        ok: false,
        message: `sizes must contain at least one of: ${SIZES.join(', ')}.`,
      },
      { status: 400 },
    );
  }

  const handle = slugifyHandle(str(body.handle, 160) ?? title);
  if (!handle) {
    return NextResponse.json(
      { ok: false, message: 'title did not produce a usable handle.' },
      { status: 400 },
    );
  }

  /* Follow the house scheme (YM-DR-104 and so on) rather than inventing
   * a parallel one, by reading what already exists in this category. */
  let sku = str(body.sku, 60);
  if (!sku) {
    const existing = await db
      .select({ sku: products.sku })
      .from(products)
      .where(eq(products.categoryId, category.id));
    sku = suggestSku(
      categoryCode(category.slug),
      existing.map((row) => row.sku),
    );
  }

  const openingStock = Number.isFinite(Number(body.openingStock))
    ? Math.max(0, Math.min(999, Math.floor(Number(body.openingStock))))
    : 5;

  const result = await createProductRecord(
    {
      title,
      handle,
      sku,
      categoryId: category.id,
      pricePaise,
      compareAtPricePaise: null,
      hsnCode: null,
      sizes,
      openingStock,
      /* Not negotiable, and not read from the request. See the note
       * at the top: this is what keeps an automated caller from ever
       * showing anything to a customer. */
      status: 'draft',
      badge: null,
      featured: false,
      madeToOrder: false,
      leadTimeDays: null,
      summary: str(body.summary, 320),
      description: str(body.description, 4000),
      colour: str(body.colour, 120),
      fabric: str(body.fabric, 200),
      modelNote: null,
      details: lines(body.details),
      care: lines(body.care),
    },
    null,
  );

  if (!result.ok) {
    const status =
      result.reason === 'handle_taken' || result.reason === 'sku_taken'
        ? 409
        : 400;
    return NextResponse.json(
      { ok: false, reason: result.reason, handle, sku },
      { status },
    );
  }

  revalidatePath('/admin/products');

  return NextResponse.json({
    ok: true,
    productId: result.productId,
    handle: result.handle,
    sku,
    variants: result.variants,
    status: 'draft',
    note: 'Created as a draft. Publish it in the admin when you are happy.',
  });
}

export function GET() {
  return NextResponse.json(
    { ok: false, message: 'POST only.' },
    { status: 405, headers: { Allow: 'POST' } },
  );
}
