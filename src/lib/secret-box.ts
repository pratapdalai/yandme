import 'server-only';

import crypto from 'node:crypto';

/* ==================================================================
 *  Encrypting secrets held in the database
 *  ------------------------------------------------------------------
 *  A Razorpay key secret can move money. Putting one in a database
 *  row in plain text means a backup file, a stray dump or read access
 *  to one table is enough to take payments as you.
 *
 *  So anything sensitive is sealed with AES-256-GCM before it is
 *  stored. GCM is authenticated: a row someone has tampered with
 *  fails to open rather than decrypting to something attacker-chosen.
 *
 *  The key comes from SECRETS_KEY in the environment, which is NOT in
 *  the database - that separation is the entire point. Without it the
 *  app refuses to store secrets at all rather than storing them
 *  readable.
 *
 *  Generate one with:
 *    node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
 * ================================================================== */

const ALGORITHM = 'aes-256-gcm';
const IV_BYTES = 12;
const KEY_BYTES = 32;

export class SecretsKeyMissing extends Error {
  constructor() {
    super(
      'SECRETS_KEY is not set, so payment credentials cannot be stored. ' +
        'Generate one with: node -e "console.log(require(\'crypto\')' +
        '.randomBytes(32).toString(\'base64\'))" and add it to the ' +
        'environment. Keep it out of the database and out of git.',
    );
    this.name = 'SecretsKeyMissing';
  }
}

function key(): Buffer {
  const raw = process.env.SECRETS_KEY?.trim();
  if (!raw) throw new SecretsKeyMissing();

  // Accept base64 or hex, and fail loudly on anything the wrong length
  // rather than silently padding it into a weak key.
  let bytes: Buffer;
  if (/^[0-9a-f]{64}$/i.test(raw)) bytes = Buffer.from(raw, 'hex');
  else bytes = Buffer.from(raw, 'base64');

  if (bytes.length !== KEY_BYTES) {
    throw new Error(
      `SECRETS_KEY must decode to ${KEY_BYTES} bytes; got ${bytes.length}.`,
    );
  }
  return bytes;
}

export function hasSecretsKey(): boolean {
  try {
    key();
    return true;
  } catch {
    return false;
  }
}

/** Seal a value for storage. Returns "v1.<iv>.<tag>.<ciphertext>". */
export function seal(plaintext: string): string {
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv(ALGORITHM, key(), iv);
  const enc = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return [
    'v1',
    iv.toString('base64url'),
    tag.toString('base64url'),
    enc.toString('base64url'),
  ].join('.');
}

/**
 * Open a sealed value, or null if it cannot be opened.
 *
 * Returns null rather than throwing so a rotated key or a corrupted
 * row degrades to "payments not configured" instead of taking the
 * whole admin down.
 */
export function open(sealed: string | null | undefined): string | null {
  if (!sealed || typeof sealed !== 'string') return null;

  const parts = sealed.split('.');
  if (parts.length !== 4 || parts[0] !== 'v1') return null;

  try {
    const decipher = crypto.createDecipheriv(
      ALGORITHM,
      key(),
      Buffer.from(parts[1]!, 'base64url'),
    );
    decipher.setAuthTag(Buffer.from(parts[2]!, 'base64url'));
    return Buffer.concat([
      decipher.update(Buffer.from(parts[3]!, 'base64url')),
      decipher.final(),
    ]).toString('utf8');
  } catch {
    return null;
  }
}

/** What the admin screen may show: enough to recognise, not to use. */
export function mask(secret: string | null): string {
  if (!secret) return 'not set';
  if (secret.length <= 8) return '••••';
  return `${'•'.repeat(8)}${secret.slice(-4)}`;
}
