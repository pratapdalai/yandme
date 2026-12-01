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
  return next(specifier, context);
}
