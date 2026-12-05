import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';

import { LIMITS, check, clientIp } from '@/lib/rate-limit';
import { MIN_SECRET_LENGTH } from './limits';
import { attachProductImages } from '@/lib/product-images';
import { secretMatches } from '@/lib/secret-compare';
import { MAX_UPLOAD_BYTES } from '@/lib/uploads';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* ==================================================================
 *  Bulk photograph import
 *  ------------------------------------------------------------------
 *  Adding imagery to a catalogue of eighteen pieces through a form,
 *  one product at a time, is an afternoon. This does the same work
 *  over HTTP so it can be scripted.
 *
 *    POST /api/import/photo
 *    Authorization: Bearer $IMPORT_SECRET
 *    multipart/form-data
 *      file    the photograph (required)
 *      handle  product slug, e.g. lucia-slip-dress (required)
 *      alt     what the photograph shows (optional, strongly wanted)
 *
 *  OFF BY DEFAULT, AND MEANT TO BE TURNED BACK OFF.
 *
 *  Without IMPORT_SECRET this answers 503 and does nothing, so the
 *  endpoint does not exist on a deployment that has not deliberately
 *  opened it. That is not the usual "secure by default" box-ticking:
 *  this writes files to disk and rows to the catalogue, which is most
 *  of what the admin's image permission grants, and it grants it to
 *  whoever holds one static string. A bearer secret cannot be revoked
 *  per-caller, does not expire, and leaves the same audit entry
 *  whoever sends it.
 *
 *  So: set the variable, run the import, clear the variable. A door
 *  that is open for an afternoon is a different proposition from one
 *  left open for the life of the shop, and clearing it is the whole
 *  of closing it - no deploy required, because the check reads the
 *  environment per request.
 *
 *  It is deliberately NOT ALLOWED to do the dangerous parts of the
 *  admin's job. It cannot create or delete a product, change a price,
 *  reorder or delete an existing photograph, or touch anything that is
 *  not imagery. The worst a stolen secret achieves is unwanted
 *  pictures on products that already exist, which is visible
 *  immediately and undone in the admin.
 * ================================================================== */

/** Same shape as the admin's own upload: one photograph per request. */
export async function POST(request: Request) {
  const expected = process.env.IMPORT_SECRET;
  if (expected && expected.trim().length < MIN_SECRET_LENGTH) {
    console.error(
      `[import] IMPORT_SECRET is shorter than ${MIN_SECRET_LENGTH} characters; refusing to open`,
    );
    return NextResponse.json(
      {
        ok: false,
        message: `IMPORT_SECRET must be at least ${MIN_SECRET_LENGTH} characters.`,
      },
      { status: 503 },
    );
  }

  if (!expected) {
    /* Not an error worth alarming over - this is the normal state. */
    return NextResponse.json(
      {
        ok: false,
        message:
          'Photograph import is not enabled. Set IMPORT_SECRET to open it, ' +
          'and clear it again when the import is done.',
      },
      { status: 503 },
    );
  }

  /* Rate limited even though it is authenticated. The secret travels in
   * a header, which is the sort of thing that ends up in a shell
   * history or a CI log, and a limit means a leaked one cannot be used
   * to fill the disk before anyone notices. */
  const ip = await clientIp();
  const allowed = await check({
    bucket: `photo-import:ip:${ip}`,
    ...LIMITS.photoImport,
    /* Fail closed. Everywhere else a limiter that cannot reach its own
     * table lets the request through, because refusing a customer over
     * a database blip is the worse error. This one writes to disk on
     * behalf of a static secret, so an unmeasurable request is one to
     * refuse. */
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
    // Vague on purpose: a prober learns nothing from the wording.
    return NextResponse.json(
      { ok: false, message: 'Not authorised.' },
      { status: 401 },
    );
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json(
      { ok: false, message: 'Expected multipart/form-data.' },
      { status: 415 },
    );
  }

  const handle = String(form.get('handle') ?? '').trim();
  if (!/^[a-z0-9-]{1,120}$/.test(handle)) {
    return NextResponse.json(
      { ok: false, message: 'handle must be a product slug.' },
      { status: 400 },
    );
  }

  const file = form.get('file');
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json(
      { ok: false, message: 'file is required and must not be empty.' },
      { status: 400 },
    );
  }

  /* Checked here as well as inside storeImage, so an oversized file is
   * refused before it is read into a Buffer rather than after. On a
   * shared host the Buffer is the thing that matters. */
  if (file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json(
      {
        ok: false,
        message: `That file is ${Math.round(file.size / 1024 / 1024)}MB; the limit is ${MAX_UPLOAD_BYTES / 1024 / 1024}MB.`,
      },
      { status: 413 },
    );
  }

  const alt = String(form.get('alt') ?? '').trim();

  const result = await attachProductImages({
    handle,
    files: [file],
    alts: [alt],
    /* Null actor, and its own audit action, so an imported photograph
     * is never mistaken later for one a person chose to upload. */
    actor: { id: null, email: null, action: 'images_imported' },
  });

  if (!result.ok) {
    const status = result.reason === 'no_product' ? 404 : 400;
    return NextResponse.json(
      { ok: false, reason: result.reason, message: result.message },
      { status },
    );
  }

  revalidatePath(`/admin/products/${handle}`);
  revalidatePath(`/product/${handle}`);
  revalidatePath('/shop');
  revalidatePath('/');

  return NextResponse.json({
    ok: true,
    handle,
    path: result.paths[0],
    position: result.positions[0],
    alt: alt || null,
    /* Advisory. The photograph is stored either way - shape, size and
     * "this piece still has only two pictures" are things the person
     * who took them can fix, and nobody else can. Omitted when there
     * is nothing to say, so a clean upload stays a quiet one. */
    ...(result.warnings.length ? { warnings: result.warnings } : {}),
  });
}

export function GET() {
  return NextResponse.json(
    { ok: false, message: 'POST only.' },
    { status: 405, headers: { Allow: 'POST' } },
  );
}
