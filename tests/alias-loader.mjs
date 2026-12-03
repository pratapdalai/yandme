/* Maps the project's "@/..." tsconfig alias onto src/, and supplies
 * the file extension TypeScript source omits, so plain node can run a
 * .mts test that imports through the alias. Test tooling only. */
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', 'src');

function withExtension(base) {
  for (const candidate of [base, `${base}.ts`, `${base}.tsx`, `${base}.mts`,
                           path.join(base, 'index.ts')]) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return candidate;
    }
  }
  return base;
}

export function resolve(specifier, context, next) {
  /* "server-only" throws the moment it is imported outside a Next
   * server build. It is a build-time guard, not behaviour, so under
   * test it resolves to nothing. */
  if (specifier === 'server-only') {
    return next(
      pathToFileURL(path.join(import.meta.dirname, 'server-only-stub.mjs')).href,
      context,
    );
  }

  if (specifier.startsWith('@/')) {
    const target = withExtension(path.join(ROOT, specifier.slice(2)));
    return next(pathToFileURL(target).href, context);
  }

  /* Relative imports INSIDE src need the same treatment, and it is
   * easy to miss because the alias above looks like it covers
   * everything. It does not: src/db/client.ts imports './schema',
   * which is a directory, and node's ESM resolver refuses a directory
   * import outright rather than looking for its index. So anything
   * reached through the alias would fail the moment it imported a
   * sibling without an extension - which is most of src.
   *
   * Only applied under src, and only when the rewrite finds a real
   * file, so a bare package specifier or a genuinely missing path
   * still fails the way it should. */
  if (specifier.startsWith('.') && context.parentURL?.startsWith('file:')) {
    const parent = path.dirname(new URL(context.parentURL).pathname);
    const joined = path.resolve(
      /* On Windows a file URL pathname starts "/C:/...". */
      process.platform === 'win32' ? parent.replace(/^[/\\]/, '') : parent,
      specifier,
    );
    if (joined.startsWith(ROOT)) {
      const target = withExtension(joined);
      if (target !== joined || fs.existsSync(target)) {
        return next(pathToFileURL(target).href, context);
      }
    }
  }

  return next(specifier, context);
}
