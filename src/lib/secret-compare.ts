import 'server-only';

/* ==================================================================
 *  Comparing a shared secret
 *  ------------------------------------------------------------------
 *  /api/revalidate and /api/maintenance each carried a private copy of
 *  this, and /api/import/photo would have been the third. Three copies
 *  of a comparison that guards write access is how one of them quietly
 *  becomes the weak one, so it lives here now.
 * ================================================================== */

/**
 * True when `given` is the expected secret, compared in constant time.
 *
 * The naive `given === expected` returns as soon as two characters
 * differ, so the time it takes reveals how much of a guess was right
 * and a secret can be recovered a character at a time. This looks at
 * every character whatever happens.
 *
 * It does still return early on a length mismatch, which leaks the
 * length. That is deliberate and standard: against a long random
 * secret, knowing its length is worth nothing, and the alternative -
 * hashing both sides to a fixed width first - is a change to how two
 * already-deployed endpoints authenticate, which is not something to
 * do as a side effect of adding a third.
 */
export function secretMatches(given: string, expected: string): boolean {
  if (given.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < given.length; i += 1) {
    diff |= given.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  return diff === 0;
}
