import fs from 'node:fs/promises';
import path from 'node:path';

import { NextResponse } from 'next/server';

import { resolveUploadPath } from '@/lib/uploads';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* ==================================================================
 *  Serve uploaded imagery
 *  ------------------------------------------------------------------
 *  Uploads live outside the project directory, because Hostinger swaps
 *  the build on every deploy and anything written inside it is lost.
 *  They are therefore read off disk and streamed from here rather than
 *  served as static files.
 *
 *  resolveUploadPath() refuses anything that escapes the upload
 *  directory. Without that check this route would happily read any
 *  file on the server.
 * ================================================================== */

const CONTENT_TYPES: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
};

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const { path: segments } = await params;
  const relative = segments.join('/');

  const extension = path.extname(relative).toLowerCase();
  const contentType = CONTENT_TYPES[extension];
  if (!contentType) {
    return new NextResponse('Not found', { status: 404 });
  }

  const file = resolveUploadPath(relative);
  if (!file) {
    // Traversal attempt. Answer exactly as for a missing file.
    return new NextResponse('Not found', { status: 404 });
  }

  try {
    const data = await fs.readFile(file);
    return new NextResponse(new Uint8Array(data), {
      headers: {
        'Content-Type': contentType,
        // Filenames are random and content never changes under one.
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return new NextResponse('Not found', { status: 404 });
  }
}
