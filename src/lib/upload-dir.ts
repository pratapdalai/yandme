import 'server-only';

import path from 'node:path';

/* ==================================================================
 *  Where uploaded photographs are stored
 *  ------------------------------------------------------------------
 *  Its own module, with no dependencies, for two reasons: src/lib/env.ts
 *  runs at boot and carries none, and src/lib/uploads.ts pulls in sharp.
 *  Both need this answer, and neither should import the other.
 *
 *  THE HAZARD. Hostinger builds into
 *
 *      ~/domains/<domain>/hbuilds/<build>/nodejs
 *
 *  and swaps a symlink on every deploy, so anything written inside the
 *  application directory is gone the next time anyone pushes - silently,
 *  and after the photographs have been live long enough to be trusted.
 *  Losing a shopkeeper's product shots weeks later is the worst outcome
 *  available here, considerably worse than refusing an upload today.
 *
 *  So this module never guesses. It recognises two layouts it can reason
 *  about, checks the answer is outside the application directory, and
 *  otherwise returns null so the caller can fail loudly.
 * ================================================================== */

/** The directory name appended to whichever parent is worked out. */
export const UPLOADS_LEAF = 'uploads';

/** Where development stores them: inside the project, and git-ignored. */
export const DEV_UPLOADS_LEAF = '.uploads';

/**
 * Is `child` the same as `parent`, or underneath it?
 *
 * Compared with a trailing separator appended, because a plain
 * startsWith() says /home/u1/uploads-old is inside /home/u1/uploads.
 */
export function isInside(parent: string, child: string): boolean {
  const withSep = parent.endsWith(path.sep) ? parent : parent + path.sep;
  return child === parent || child.startsWith(withSep);
}

/** Every ancestor of `from`, nearest first, including `from` itself. */
function ancestors(from: string): string[] {
  const chain: string[] = [];
  let cursor = path.resolve(from);
  while (true) {
    chain.push(cursor);
    const up = path.dirname(cursor);
    if (up === cursor) return chain;
    cursor = up;
  }
}

/**
 * A storage directory worked out from where the application is running,
 * or null if nothing recognisable can be concluded.
 *
 * Pure, and takes the working directory as an argument, so the layouts
 * below are testable without being deployed to them.
 *
 * TWO LAYOUTS, both Hostinger's:
 *
 *   1. A `hbuilds` segment. Everything from there down is replaced on
 *      deploy, so its parent - the per-domain root - is the nearest
 *      ancestor that survives.
 *
 *        ~/domains/yandm.in/hbuilds/current/nodejs
 *                          ^-- uploads go here
 *
 *   2. A directory sitting directly inside `domains`. That is the
 *      per-domain root itself, which is the same answer by a different
 *      route, and covers a plain ~/domains/<domain>/public_html deploy.
 *
 *  Both give ~/domains/<domain>/uploads, which is what README.md has
 *  always told the deployer to set by hand.
 *
 * WHY NOT FALL BACK TO THE HOME DIRECTORY. It would make this function
 * answer on every host, which reads like an improvement and is not. On
 * a containerised host $HOME is usually inside the image, so ~/uploads
 * is wiped on the next build - the exact silent loss described above,
 * now with nothing to warn the deployer. An unrecognised layout is a
 * question this module cannot answer, and saying so is the useful
 * reply.
 */
export function deriveUploadDir(cwd: string): string | null {
  const application = path.resolve(cwd);

  for (const directory of ancestors(application)) {
    const name = path.basename(directory);
    const parent = path.dirname(directory);

    const isBuildRoot = name === 'hbuilds';
    const isDomainRoot = path.basename(parent) === 'domains';
    if (!isBuildRoot && !isDomainRoot) continue;

    const domainRoot = isBuildRoot ? parent : directory;
    const candidate = path.join(domainRoot, UPLOADS_LEAF);

    /* The whole point of deriving a path is that a deploy cannot reach
     * it. If the arithmetic above ever lands back inside the
     * application, it has failed at the one thing it exists to do. */
    if (!isInside(application, candidate)) return candidate;
  }

  return null;
}

export type UploadRoot =
  /** UPLOAD_DIR was set. Always wins; never second-guessed. */
  | { directory: string; source: 'configured' }
  /** Worked out from the deployment layout. */
  | { directory: string; source: 'derived' }
  /** Inside the project, development only. */
  | { directory: string; source: 'development' }
  /** Production, and nothing safe to conclude. The caller must refuse. */
  | { directory: null; source: 'unresolved' };

/**
 * The full precedence, in one place so the startup report and the
 * upload itself can never disagree about where files are going.
 */
export function resolveUploadRoot(
  options: {
    configured?: string | undefined;
    isProduction: boolean;
    cwd?: string;
  },
): UploadRoot {
  const cwd = options.cwd ?? process.cwd();

  const configured = options.configured?.trim();
  if (configured) {
    return { directory: path.resolve(configured), source: 'configured' };
  }

  if (!options.isProduction) {
    return {
      directory: path.resolve(cwd, DEV_UPLOADS_LEAF),
      source: 'development',
    };
  }

  const derived = deriveUploadDir(cwd);
  return derived
    ? { directory: derived, source: 'derived' }
    : { directory: null, source: 'unresolved' };
}

/** What `resolveUploadRoot` decides for this process, right now. */
export function currentUploadRoot(): UploadRoot {
  return resolveUploadRoot({
    configured: process.env.UPLOAD_DIR,
    isProduction: process.env.NODE_ENV === 'production',
  });
}

/**
 * The message shown when production has nowhere safe to put a file.
 * Shared so the startup warning and the upload error read alike.
 */
export const UNRESOLVED_MESSAGE =
  'UPLOAD_DIR is not set and this deployment layout is not one the ' +
  'default can be worked out from. Point it at a writable directory ' +
  'OUTSIDE the application, for example ' +
  '/home/<user>/domains/yandm.in/uploads. The application directory is ' +
  'replaced on every deploy, so anything stored inside it is lost.';
