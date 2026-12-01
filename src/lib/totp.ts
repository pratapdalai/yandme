import crypto from 'node:crypto';

/* ==================================================================
 *  TOTP - time-based one-time passwords (RFC 6238)
 *  ------------------------------------------------------------------
 *  The six digits in Google Authenticator, Authy, 1Password or any
 *  other authenticator app.
 *
 *  Written against the RFC rather than pulled from a package, for the
 *  same reason scrypt came from Node's standard library: the whole
 *  algorithm is about forty lines, it never changes, and a dependency
 *  in the login path is a dependency that can be compromised into the
 *  login path. tests/totp.test.mts checks it against the published
 *  test vectors in RFC 6238 Appendix B, which is the only way to know
 *  an implementation of this is actually right.
 *
 *  SHA-1 is specified by the RFC and is what every authenticator app
 *  expects. Its collision weaknesses do not apply to HMAC, and
 *  choosing SHA-256 here would mean codes that most apps cannot
 *  generate - interoperability is the point of following the spec.
 * ================================================================== */

const DIGITS = 6;
const PERIOD_SECONDS = 30;

/* How many 30-second steps either side of now to accept.
 *
 * 1 means a code stays valid for about 90 seconds. Phone clocks drift,
 * people finish typing late, and the alternative is a stream of
 * support messages saying "it says the code is wrong". Wider than this
 * starts to matter: each extra step is another code an attacker who is
 * watching the screen gets to reuse. */
const DRIFT_STEPS = 1;

/* ------------------------------------------------------------------
 *  base32, as authenticator apps expect the shared secret
 * ------------------------------------------------------------------ */

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function base32Encode(buffer: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = '';

  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) output += ALPHABET[(value << (5 - bits)) & 31];

  // No '=' padding: every authenticator app accepts it without, and
  // padding in a QR payload is just more to scan.
  return output;
}

export function base32Decode(input: string): Buffer {
  const clean = input.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];

  for (const char of clean) {
    const index = ALPHABET.indexOf(char);
    if (index === -1) continue;
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

/* ------------------------------------------------------------------
 *  The algorithm
 * ------------------------------------------------------------------ */

/** A new shared secret, base32 encoded for the app to scan or type. */
export function generateSecret(): string {
  return base32Encode(crypto.randomBytes(20));
}

/** The code for one 30-second step. Exported for the test vectors. */
export function codeForCounter(
  secret: Buffer,
  counter: number,
  digits = DIGITS,
  algorithm: 'sha1' | 'sha256' | 'sha512' = 'sha1',
): string {
  // The counter is a 64-bit big-endian integer.
  const message = Buffer.alloc(8);
  message.writeBigUInt64BE(BigInt(counter));

  const digest = crypto.createHmac(algorithm, secret).update(message).digest();

  // Dynamic truncation, RFC 4226 section 5.4: the low nibble of the
  // last byte picks where in the digest to read four bytes from.
  const offset = digest[digest.length - 1]! & 0x0f;
  const binary =
    ((digest[offset]! & 0x7f) << 24) |
    ((digest[offset + 1]! & 0xff) << 16) |
    ((digest[offset + 2]! & 0xff) << 8) |
    (digest[offset + 3]! & 0xff);

  return String(binary % 10 ** digits).padStart(digits, '0');
}

/** The code an app would be showing right now. */
export function currentCode(secretBase32: string, at = Date.now()): string {
  const counter = Math.floor(at / 1000 / PERIOD_SECONDS);
  return codeForCounter(base32Decode(secretBase32), counter);
}

/**
 * True if `token` is a code this secret produced near `at`.
 *
 * The comparison is constant-time. Comparing codes with === leaks,
 * through timing, how many leading digits were right, which over many
 * attempts is enough to narrow the search.
 */
export function verifyCode(
  secretBase32: string,
  token: string,
  at = Date.now(),
): boolean {
  const cleaned = token.replace(/\D/g, '');
  if (cleaned.length !== DIGITS) return false;

  const secret = base32Decode(secretBase32);
  if (secret.length === 0) return false;

  const counter = Math.floor(at / 1000 / PERIOD_SECONDS);
  const expected = Buffer.from(cleaned);

  let matched = false;
  for (let step = -DRIFT_STEPS; step <= DRIFT_STEPS; step += 1) {
    const candidate = Buffer.from(codeForCounter(secret, counter + step));
    // No early exit: checking every step regardless keeps the time
    // taken independent of which one matched.
    if (
      candidate.length === expected.length &&
      crypto.timingSafeEqual(candidate, expected)
    ) {
      matched = true;
    }
  }
  return matched;
}

/**
 * The otpauth:// URI an authenticator app scans.
 *
 * The issuer appears twice by convention - once as a label prefix for
 * apps that only read the label, once as a parameter for apps that
 * read parameters.
 */
export function otpauthUri({
  secret,
  account,
  issuer,
}: {
  secret: string;
  account: string;
  issuer: string;
}): string {
  const label = encodeURIComponent(`${issuer}:${account}`);
  const params = new URLSearchParams({
    secret,
    issuer,
    algorithm: 'SHA1',
    digits: String(DIGITS),
    period: String(PERIOD_SECONDS),
  });
  return `otpauth://totp/${label}?${params.toString()}`;
}

/* ------------------------------------------------------------------
 *  Recovery codes
 * ------------------------------------------------------------------ */

const RECOVERY_COUNT = 10;
const RECOVERY_ALPHABET = '23456789abcdefghjkmnpqrstuvwxyz';

/**
 * Codes to get back in when the phone is lost.
 *
 * Deliberately not hex: the alphabet leaves out 0/o/1/l/i so a code
 * read off paper and typed in cannot be wrong in the one way people
 * always get wrong. Formatted in two groups for the same reason.
 */
export function generateRecoveryCodes(count = RECOVERY_COUNT): string[] {
  const codes: string[] = [];
  for (let i = 0; i < count; i += 1) {
    let code = '';
    const bytes = crypto.randomBytes(10);
    for (const byte of bytes) {
      code += RECOVERY_ALPHABET[byte % RECOVERY_ALPHABET.length];
    }
    codes.push(`${code.slice(0, 5)}-${code.slice(5)}`);
  }
  return codes;
}

/** Strips formatting so "ab3k9-xr2mq" and "AB3K9XR2MQ" are the same code. */
export function normaliseRecoveryCode(input: string): string {
  return input.toLowerCase().replace(/[^a-z0-9]/g, '');
}
