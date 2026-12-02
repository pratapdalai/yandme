import {
  base32Decode,
  base32Encode,
  codeForCounter,
  currentCode,
  generateRecoveryCodes,
  generateSecret,
  normaliseRecoveryCode,
  otpauthUri,
  verifyCode,
} from '@/lib/totp.ts';

let failures = 0;

function expect(label: string, got: unknown, want: unknown) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) {
    failures += 1;
    console.log(`FAIL  ${label}\n        got  ${JSON.stringify(got)}\n        want ${JSON.stringify(want)}`);
  } else {
    console.log(`PASS  ${label}`);
  }
}

/* ==================================================================
 *  RFC 6238 Appendix B test vectors
 *  ------------------------------------------------------------------
 *  The published reference values. If these pass, the implementation
 *  agrees with every authenticator app in existence; if they fail,
 *  nothing else about it matters.
 *
 *  The RFC's vectors are 8 digits. The seed is the ASCII string
 *  "12345678901234567890" used directly as HMAC key bytes.
 * ================================================================== */

const SEED_SHA1 = Buffer.from('12345678901234567890', 'ascii');
const STEP = 30;

const VECTORS: [number, string][] = [
  [59, '94287082'],
  [1111111109, '07081804'],
  [1111111111, '14050471'],
  [1234567890, '89005924'],
  [2000000000, '69279037'],
  [20000000000, '65353130'],
];

for (const [seconds, want] of VECTORS) {
  const counter = Math.floor(seconds / STEP);
  expect(
    `RFC 6238 vector t=${seconds}`,
    codeForCounter(SEED_SHA1, counter, 8, 'sha1'),
    want,
  );
}

/* --- base32 round trip --------------------------------------------- */

const raw = Buffer.from('12345678901234567890', 'ascii');
expect('base32 encodes the RFC seed', base32Encode(raw), 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ');
expect('base32 round trip', base32Decode(base32Encode(raw)).toString('ascii'), '12345678901234567890');
expect(
  'base32 ignores spaces and case',
  base32Decode('gezd gnbv gy3t qojq GEZDGNBVGY3TQOJQ').length,
  20,
);

/* --- a generated secret behaves ------------------------------------ */

const secret = generateSecret();
expect('generated secret is 32 base32 chars (160 bits)', secret.length, 32);
expect('secret decodes to 20 bytes', base32Decode(secret).length, 20);

const now = Date.UTC(2026, 0, 1, 12, 0, 0);
const code = currentCode(secret, now);
expect('current code is 6 digits', /^\d{6}$/.test(code), true);
expect('the current code verifies', verifyCode(secret, code, now), true);

/* --- clock drift: +/- one step is accepted, two is not ------------- */

expect('code from 25s ago still works', verifyCode(secret, currentCode(secret, now - 25_000), now), true);
expect('code from 25s ahead works', verifyCode(secret, currentCode(secret, now + 25_000), now), true);
expect('code from 5 minutes ago is refused', verifyCode(secret, currentCode(secret, now - 300_000), now), false);
expect('code from 5 minutes ahead is refused', verifyCode(secret, currentCode(secret, now + 300_000), now), false);

/* --- rubbish is refused -------------------------------------------- */

for (const bad of ['', '12345', '1234567', 'abcdef', '000000']) {
  // '000000' could in principle be a real code; the odds are 1 in a
  // million and this secret is fixed, so it is safe to assert here.
  expect(`refuses "${bad}"`, verifyCode(secret, bad, now), false);
}

expect(
  'another secret does not verify this code',
  verifyCode(generateSecret(), code, now),
  false,
);

/* --- formatting tolerance ------------------------------------------ */

expect('accepts a code typed with a space', verifyCode(secret, `${code.slice(0, 3)} ${code.slice(3)}`, now), true);

/* --- otpauth URI ---------------------------------------------------- */

const uri = otpauthUri({ secret, account: 'owner@yandm.in', issuer: 'You & Me' });
expect('uri scheme', uri.startsWith('otpauth://totp/'), true);
expect('uri carries the secret', uri.includes(`secret=${secret}`), true);
expect('uri issuer is encoded', uri.includes('issuer=You+%26+Me'), true);
expect('uri label is encoded', uri.includes('You%20%26%20Me%3Aowner%40yandm.in'), true);

/* --- recovery codes -------------------------------------------------- */

const codes = generateRecoveryCodes();
expect('ten recovery codes', codes.length, 10);
expect('all distinct', new Set(codes).size, 10);
expect('shape is 5-5', /^[a-z0-9]{5}-[a-z0-9]{5}$/.test(codes[0]!), true);
expect(
  'no ambiguous characters',
  codes.some((c) => /[01oli]/.test(c)),
  false,
);
expect(
  'normalising strips case and dashes',
  normaliseRecoveryCode('AB3K9-XR2MQ'),
  'ab3k9xr2mq',
);

console.log(failures === 0 ? '\nall passed' : `\n${failures} FAILED`);
process.exit(failures === 0 ? 0 : 1);
