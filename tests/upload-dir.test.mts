/**
 * Where uploaded photographs go.
 *
 * Worth testing carefully because the failure is invisible and late:
 * a directory inside the application works perfectly until the next
 * deploy replaces it, and by then the photographs have been live long
 * enough that nobody suspects the storage path.
 *
 *   node --import ./tests/register.mjs tests/upload-dir.test.mts
 */
import path from 'node:path';

import {
  deriveUploadDir,
  isInside,
  resolveUploadRoot,
} from '@/lib/upload-dir';

let failures = 0;
function expect(label: string, got: unknown, want: unknown) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failures += 1;
  console.log(
    `${ok ? 'PASS' : 'FAIL'}  ${label}${ok ? '' : `  got=${JSON.stringify(got)} want=${JSON.stringify(want)}`}`,
  );
}

/* Every path, expected and given, goes through the same resolve, so
 * this reads identically on Windows - where the separator differs and
 * a drive letter is prepended - and on the POSIX host it deploys to. */
const p = (...parts: string[]) => path.resolve(path.join(...parts));

/* ==================================================================
 *  1. isInside
 * ================================================================== */

expect('a directory is inside itself', isInside(p('/a/b'), p('/a/b')), true);
expect('a child is inside', isInside(p('/a/b'), p('/a/b/c')), true);
expect('a parent is not inside its child', isInside(p('/a/b/c'), p('/a/b')), false);
expect('a sibling is not inside', isInside(p('/a/b'), p('/a/c')), false);

/* The reason the separator is appended rather than using startsWith on
 * the bare string: these two share a prefix and nothing else. */
expect(
  'a name that merely starts the same is not inside',
  isInside(p('/a/uploads'), p('/a/uploads-old')),
  false,
);

/* ==================================================================
 *  2. The Hostinger build layout
 * ================================================================== */

expect(
  'a hbuilds deploy stores above the build directory',
  deriveUploadDir(p('/home/u123/domains/yandm.in/hbuilds/current/nodejs')),
  p('/home/u123/domains/yandm.in/uploads'),
);

/* Hostinger swaps `current` for a build id; the answer must not move
 * when it does, or every deploy would orphan the previous photographs. */
expect(
  'the same answer whatever the build is called',
  deriveUploadDir(p('/home/u123/domains/yandm.in/hbuilds/8f2a91/nodejs')),
  p('/home/u123/domains/yandm.in/uploads'),
);

expect(
  'and whatever the depth below hbuilds',
  deriveUploadDir(p('/home/u123/domains/yandm.in/hbuilds/current')),
  p('/home/u123/domains/yandm.in/uploads'),
);

/* This is the value README.md has always told the deployer to set by
 * hand, which is the point: the default lands on the documented
 * directory, so an existing manual setting and the new default agree
 * and no photograph is orphaned by adopting it. */
expect(
  'the derived path matches what README tells you to set',
  deriveUploadDir(p('/home/u123/domains/yandm.in/hbuilds/current/nodejs')),
  p('/home/u123/domains/yandm.in', 'uploads'),
);

/* ==================================================================
 *  3. The plain per-domain layout
 * ================================================================== */

expect(
  'a public_html deploy stores beside it, not under it',
  deriveUploadDir(p('/home/u123/domains/yandm.in/public_html')),
  p('/home/u123/domains/yandm.in/uploads'),
);

/* Deployed AT the per-domain root, there is no safe answer, and this
 * one is worth stating because it looks like it should work.
 * ~/domains/yandm.in/uploads reads like the obvious place - it is the
 * very path README recommends - but if the application is itself
 * ~/domains/yandm.in then that directory is INSIDE it and the deploy
 * takes it. ~/domains/uploads would escape, and be shared by every
 * domain on the account. So: no answer, and the refusal sends the
 * deployer to UPLOAD_DIR, which is the only thing that can be right
 * here. */
expect(
  'deployed at the per-domain root, there is nowhere safe below it',
  deriveUploadDir(p('/home/u123/domains/yandm.in')),
  null,
);

/* ==================================================================
 *  4. It refuses rather than guesses
 * ------------------------------------------------------------------
 *  The tempting fallback is the home directory, which would make this
 *  function answer everywhere. On a containerised host $HOME is inside
 *  the image, so that answer is wiped on the next build - the same
 *  silent loss, with no warning left for anyone. An unrecognised
 *  layout has no safe answer and null says so.
 * ================================================================== */

expect(
  'an unrecognised layout gets no answer',
  deriveUploadDir(p('/srv/app/yandme')),
  null,
);
expect('a docker-style root gets no answer', deriveUploadDir(p('/app')), null);
expect(
  'a home-directory checkout gets no answer',
  deriveUploadDir(p('/home/u123/yandme')),
  null,
);

/* ==================================================================
 *  5. The answer is never inside the application
 * ------------------------------------------------------------------
 *  The one invariant that matters. Whatever the layout, a derived
 *  directory that a deploy can reach is worse than no directory.
 * ================================================================== */

const layouts = [
  '/home/u123/domains/yandm.in/hbuilds/current/nodejs',
  '/home/u123/domains/yandm.in/hbuilds/8f2a91/nodejs',
  '/home/u123/domains/yandm.in/public_html',
  '/home/u123/domains/yandm.in',
  '/home/u123/domains/other.example/hbuilds/current/nodejs',
  '/srv/app/yandme',
  '/app',
];

const escapes = layouts.filter((cwd) => {
  const derived = deriveUploadDir(p(cwd));
  return derived !== null && isInside(p(cwd), derived);
});
expect('no layout derives a path inside the application', escapes, []);

/* ==================================================================
 *  6. Precedence
 * ================================================================== */

expect(
  'UPLOAD_DIR wins over the derived default',
  resolveUploadRoot({
    configured: p('/var/yandm-photos'),
    isProduction: true,
    cwd: p('/home/u123/domains/yandm.in/hbuilds/current/nodejs'),
  }),
  { directory: path.resolve(p('/var/yandm-photos')), source: 'configured' },
);

expect(
  'whitespace is not a setting',
  resolveUploadRoot({
    configured: '   ',
    isProduction: true,
    cwd: p('/home/u123/domains/yandm.in/hbuilds/current/nodejs'),
  }).source,
  'derived',
);

expect(
  'production with a recognised layout needs no configuration',
  resolveUploadRoot({
    isProduction: true,
    cwd: p('/home/u123/domains/yandm.in/hbuilds/current/nodejs'),
  }),
  { directory: p('/home/u123/domains/yandm.in/uploads'), source: 'derived' },
);

expect(
  'production with nothing to go on reports unresolved, not a guess',
  resolveUploadRoot({ isProduction: true, cwd: p('/srv/app/yandme') }),
  { directory: null, source: 'unresolved' },
);

/* Development keeps its in-project directory, including on a layout
 * that would have derived something else. Running the dev server must
 * not write into the directory a deploy will later use. */
expect(
  'development stays inside the project',
  resolveUploadRoot({
    isProduction: false,
    cwd: p('/home/u123/domains/yandm.in/hbuilds/current/nodejs'),
  }),
  {
    directory: path.resolve(
      p('/home/u123/domains/yandm.in/hbuilds/current/nodejs'),
      '.uploads',
    ),
    source: 'development',
  },
);

expect(
  'and development never reports unresolved',
  resolveUploadRoot({ isProduction: false, cwd: p('/srv/app/yandme') }).source,
  'development',
);

console.log(failures === 0 ? '\nall passed' : `\n${failures} FAILED`);
process.exit(failures === 0 ? 0 : 1);
