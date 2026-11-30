import crypto from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(crypto.scrypt) as (
  password: crypto.BinaryLike,
  salt: crypto.BinaryLike,
  keylen: number,
  options: crypto.ScryptOptions,
) => Promise<Buffer>;

/* ==================================================================
 *  Password hashing
 *  ------------------------------------------------------------------
 *  scrypt, from Node's standard library.
 *
 *  docs/DATA-MODEL.md says argon2id, and argon2id would be marginally
 *  better. It is not used here because every argon2 package for Node
 *  is a native module, and this app is built on Hostinger's shared
 *  hosting where a native build failing turns into a failed deploy.
 *  scrypt is memory-hard, is on OWASP's list of acceptable password
 *  hashes, and ships with Node - so it cannot fail to install.
 *
 *  Parameters are stored inside the hash, so they can be raised later
 *  without invalidating anyone's existing password.
 * ================================================================== */

/**
 * N=2^15 is 32 MiB per hash. Deliberately below OWASP's 64 MiB
 * suggestion: this runs on shared hosting with a modest memory
 * ceiling, and p=2 buys back some of the work factor. Logins are rare
 * - two people - so the cost is paid almost never.
 */
const PARAMS = { N: 2 ** 15, r: 8, p: 2 } as const;
const KEY_LENGTH = 32;
const SALT_LENGTH = 16;

/** scrypt needs its memory ceiling raised to match N, r and p. */
const maxmem = (N: number, r: number, p: number) => 256 * N * r + 128 * r * p + 1024;

const b64 = (buffer: Buffer) => buffer.toString('base64url');

export async function hashPassword(password: string): Promise<string> {
  const { N, r, p } = PARAMS;
  const salt = crypto.randomBytes(SALT_LENGTH);
  const derived = await scrypt(password.normalize('NFKC'), salt, KEY_LENGTH, {
    N,
    r,
    p,
    maxmem: maxmem(N, r, p),
  });
  return `scrypt$${N}$${r}$${p}$${b64(salt)}$${b64(derived)}`;
}

/**
 * Verify a password. Returns false for anything malformed rather than
 * throwing, so a corrupt row cannot become a 500 on the login page.
 */
export async function verifyPassword(
  password: string,
  stored: string,
): Promise<boolean> {
  try {
    const parts = stored.split('$');
    if (parts.length !== 6 || parts[0] !== 'scrypt') return false;

    const N = Number(parts[1]);
    const r = Number(parts[2]);
    const p = Number(parts[3]);
    const salt = Buffer.from(parts[4]!, 'base64url');
    const expected = Buffer.from(parts[5]!, 'base64url');

    if (!Number.isInteger(N) || !Number.isInteger(r) || !Number.isInteger(p)) {
      return false;
    }
    // Refuse absurd parameters from a tampered row rather than trying
    // to allocate gigabytes.
    if (N > 2 ** 20 || r > 32 || p > 16) return false;

    const derived = await scrypt(
      password.normalize('NFKC'),
      salt,
      expected.length,
      { N, r, p, maxmem: maxmem(N, r, p) },
    );

    // Constant time: never leak how much of the hash matched.
    return (
      derived.length === expected.length &&
      crypto.timingSafeEqual(derived, expected)
    );
  } catch {
    return false;
  }
}

/** True when a stored hash was made with weaker parameters than we now use. */
export function needsRehash(stored: string): boolean {
  const parts = stored.split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') return true;
  return (
    Number(parts[1]) < PARAMS.N ||
    Number(parts[2]) < PARAMS.r ||
    Number(parts[3]) < PARAMS.p
  );
}

/** A readable, high-entropy password for a new admin account. */
export function generatePassword(length = 20): string {
  // No look-alike characters: someone has to type this once.
  const alphabet = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(length * 2);
  let out = '';
  for (let i = 0; out.length < length && i < bytes.length; i += 1) {
    // Rejection sampling, so every character is equally likely.
    const value = bytes[i]!;
    if (value >= 256 - (256 % alphabet.length)) continue;
    out += alphabet[value % alphabet.length];
  }
  return out;
}
