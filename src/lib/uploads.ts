import 'server-only';

import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

import sharp from 'sharp';

import {
  UNRESOLVED_MESSAGE,
  currentUploadRoot,
} from '@/lib/upload-dir';

/* ==================================================================
 *  Uploaded imagery
 *  ------------------------------------------------------------------
 *  WHERE: never inside the project directory.
 *
 *  Hostinger builds into ~/domains/<domain>/hbuilds/current/nodejs and
 *  swaps a symlink on every deploy, so anything written inside the app
 *  is gone the next time you push. UPLOAD_DIR must point somewhere
 *  outside that - e.g. ~/domains/yandm.in/uploads - and the files are
 *  served back through src/app/uploads/[...path]/route.ts.
 *
 *  WHAT: never the bytes that were uploaded.
 *
 *  Every file is decoded and re-encoded by sharp. That guarantees it is
 *  genuinely an image, drops EXIF (which carries camera serial numbers
 *  and GPS coordinates), and means a file crafted to exploit an image
 *  parser downstream never reaches anyone.
 * ================================================================== */

/**
 * The largest photograph that may be sent, per request.
 *
 * Generous on purpose: a phone photograph is 3-8MB and a camera JPEG
 * straight off a card can be 20MB+, and being told to go and shrink it
 * first is not something a shopkeeper should have to do. Whatever
 * arrives is re-encoded below to at most 2000px, so the file that ends
 * up stored is a few hundred kilobytes regardless of what came in.
 *
 * It cannot be unbounded. The file is read into a Buffer to be
 * re-encoded, so its size is memory on a shared host, and a number
 * here is the difference between refusing one upload and taking the
 * whole site down. The admin sends one photograph per request, so this
 * is a per-photo limit, not a budget for the batch.
 *
 * MUST STAY BELOW BOTH framework caps in next.config.mjs:
 * serverActions.bodySizeLimit and experimental.proxyClientMaxBodySize.
 * Both are enforced before this code runs, so whichever is smallest
 * wins and none of the messages below can appear beneath it.
 *
 * The second one is easy to miss and was: it defaults to 10MB, applies
 * because src/proxy.ts runs on these routes, and silently truncated
 * every photograph above it - which for a 30MP camera is most of them.
 */
export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

/**
 * The longest edge kept, in pixels.
 *
 * Big enough for the product page's lightbox on a retina screen,
 * small enough that a page of them still loads on a phone.
 */
const MAX_EDGE = 2000;
const JPEG_QUALITY = 82;

const ACCEPTED = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
  'image/tiff',
]);

/**
 * Absolute path to the upload directory.
 *
 * The decision itself lives in src/lib/upload-dir.ts, which carries no
 * dependencies so the startup check can reach the same answer. Three
 * outcomes:
 *
 *   configured   UPLOAD_DIR was set, and always wins.
 *   derived      worked out from the deployment layout. Hostinger puts
 *                the build under ~/domains/<domain>/hbuilds/..., so the
 *                per-domain root above it survives a deploy and that is
 *                where the files go. No panel setting needed.
 *   development  ./.uploads, inside the project and git-ignored.
 *
 * and one refusal: production on a layout the default cannot be worked
 * out from. That throws, as it always has. The application directory is
 * replaced on every deploy, so a wrong guess here loses photographs
 * weeks after they were uploaded - refusing is the kinder failure.
 */
export function uploadDir(): string {
  const root = currentUploadRoot();
  if (root.directory === null) throw new Error(UNRESOLVED_MESSAGE);
  return root.directory;
}

/**
 * Resolve a public path such as "2026/ab12cd.jpg" to a file on disk,
 * or null if it escapes the upload directory.
 *
 * The check is done on the *resolved* path. Rejecting ".." in the input
 * is not enough: encodings, symlinks and absolute paths all get past
 * that, and a traversal here would serve arbitrary files off the server.
 */
export function resolveUploadPath(relative: string): string | null {
  const root = uploadDir();
  const target = path.resolve(root, relative);
  const withSep = root.endsWith(path.sep) ? root : root + path.sep;
  return target === root || target.startsWith(withSep) ? target : null;
}

export type StoredImage = {
  /** The URL the site uses, e.g. /uploads/2026/ab12cd34.jpg */
  url: string;
  width: number;
  height: number;
  bytes: number;
};

export async function storeImage(file: File): Promise<StoredImage> {
  if (file.size === 0) throw new Error('That file is empty.');
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error(
      `That file is ${(file.size / 1024 / 1024).toFixed(1)} MB. The limit is ${
        MAX_UPLOAD_BYTES / 1024 / 1024
      } MB.`,
    );
  }
  // The browser's type is a hint, not proof - sharp below is the proof.
  if (file.type && !ACCEPTED.has(file.type)) {
    throw new Error(`${file.type} is not an image we can use.`);
  }

  const input = Buffer.from(await file.arrayBuffer());

  let pipeline = sharp(input, { failOn: 'error' });
  const meta = await pipeline.metadata();
  if (!meta.width || !meta.height) {
    throw new Error('That file is not an image.');
  }

  pipeline = pipeline
    // Honour the orientation flag, then discard it along with everything
    // else in the metadata.
    .rotate()
    .resize({
      width: MAX_EDGE,
      height: MAX_EDGE,
      fit: 'inside',
      withoutEnlargement: true,
    })
    .jpeg({ quality: JPEG_QUALITY, mozjpeg: true, progressive: true });

  const { data, info } = await pipeline.toBuffer({ resolveWithObject: true });

  // Filenames are random: never derived from what the uploader called it.
  const folder = String(new Date().getFullYear());
  const name = `${crypto.randomBytes(8).toString('hex')}.jpg`;

  const directory = path.join(uploadDir(), folder);
  await fs.mkdir(directory, { recursive: true });
  await fs.writeFile(path.join(directory, name), data);

  return {
    url: `/uploads/${folder}/${name}`,
    width: info.width,
    height: info.height,
    bytes: info.size,
  };
}

/** Remove a stored file. Missing files are not an error. */
export async function deleteStoredImage(url: string): Promise<void> {
  if (!url.startsWith('/uploads/')) return;
  const target = resolveUploadPath(url.slice('/uploads/'.length));
  if (!target) return;
  await fs.rm(target, { force: true });
}
