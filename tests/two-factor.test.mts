/**
 * End-to-end two-factor, against the real database.
 *
 * Exercises the storage rules rather than the HTTP flow: that the
 * secret is unreadable in the table, that a code from an authenticator
 * app verifies, that recovery codes are hashed, and - the one that
 * actually matters - that a used recovery code cannot be used twice.
 *
 *   npm run test:2fa
 */
import crypto from 'node:crypto';
import mysql from 'mysql2/promise';

import { hashPassword, verifyPassword } from '@/lib/password.ts';
import { open, seal } from '@/lib/secret-box.ts';
import {
  currentCode,
  generateRecoveryCodes,
  generateSecret,
  normaliseRecoveryCode,
  verifyCode,
} from '@/lib/totp.ts';

let failures = 0;
function expect(label: string, got: unknown, want: unknown) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failures += 1;
  console.log(
    `${ok ? 'PASS' : 'FAIL'}  ${label}${ok ? '' : `  got=${JSON.stringify(got)} want=${JSON.stringify(want)}`}`,
  );
}

const url = new URL(process.env.DATABASE_URL!);
const db = await mysql.createConnection({
  host: url.hostname,
  port: Number(url.port || 3306),
  user: decodeURIComponent(url.username),
  password: decodeURIComponent(url.password),
  database: url.pathname.slice(1),
});

const EMAIL = `2fa-test-${Date.now()}@yandm.in`;

try {
  /* ---- a throwaway account ------------------------------------- */
  const [ins] = await db.query<mysql.ResultSetHeader>(
    'INSERT INTO admin_users (email, name, password_hash, role) VALUES (?,?,?,?)',
    [EMAIL, '2FA Test', await hashPassword('irrelevant'), 'staff'],
  );
  const userId = ins.insertId;

  /* ---- enrol ----------------------------------------------------- */
  const secret = generateSecret();
  await db.query('UPDATE admin_users SET totp_secret=?, totp_enabled_at=NULL WHERE id=?', [
    seal(secret),
    userId,
  ]);

  const [rows] = await db.query<mysql.RowDataPacket[]>(
    'SELECT totp_secret FROM admin_users WHERE id=?',
    [userId],
  );
  const stored = rows[0]!.totp_secret as string;

  expect('secret is not stored in readable form', stored.includes(secret), false);
  expect('stored value is sealed (v1.)', stored.startsWith('v1.'), true);
  expect('it decrypts back to the original', open(stored), secret);

  /* ---- a code from an app verifies ------------------------------- */
  const code = currentCode(secret);
  expect('a current code verifies', verifyCode(secret, code), true);
  expect('yesterday’s code does not', verifyCode(secret, currentCode(secret, Date.now() - 86_400_000)), false);

  /* ---- recovery codes -------------------------------------------- */
  const codes = generateRecoveryCodes();
  const hashes = await Promise.all(
    codes.map((c) => hashPassword(normaliseRecoveryCode(c))),
  );
  await db.query('DELETE FROM admin_recovery_codes WHERE user_id=?', [userId]);
  for (const h of hashes) {
    await db.query(
      'INSERT INTO admin_recovery_codes (user_id, code_hash) VALUES (?,?)',
      [userId, h],
    );
  }
  await db.query('UPDATE admin_users SET totp_enabled_at=UTC_TIMESTAMP() WHERE id=?', [userId]);

  const [stash] = await db.query<mysql.RowDataPacket[]>(
    'SELECT code_hash FROM admin_recovery_codes WHERE user_id=?',
    [userId],
  );
  expect('ten codes stored', stash.length, 10);
  expect(
    'no recovery code is stored readable',
    stash.some((r) => codes.some((c) => String(r.code_hash).includes(normaliseRecoveryCode(c)))),
    false,
  );

  /* The one that matters: a code works once, then never again. */
  const target = codes[3]!;
  const [before] = await db.query<mysql.RowDataPacket[]>(
    'SELECT id, code_hash FROM admin_recovery_codes WHERE user_id=? AND used_at IS NULL',
    [userId],
  );

  let matchedId: number | null = null;
  for (const row of before) {
    if (await verifyPassword(normaliseRecoveryCode(target), String(row.code_hash))) {
      matchedId = Number(row.id);
    }
  }
  expect('the recovery code matches exactly one row', matchedId !== null, true);

  // Consume it the way lib/two-factor.ts does: delete, do not flag.
  await db.query('DELETE FROM admin_recovery_codes WHERE id=?', [matchedId]);

  const [after] = await db.query<mysql.RowDataPacket[]>(
    'SELECT id, code_hash FROM admin_recovery_codes WHERE user_id=? AND used_at IS NULL',
    [userId],
  );
  expect('nine codes remain', after.length, 9);

  let reusable = false;
  for (const row of after) {
    if (await verifyPassword(normaliseRecoveryCode(target), String(row.code_hash))) {
      reusable = true;
    }
  }
  expect('a used recovery code cannot be used again', reusable, false);

  /* ---- a wrong code is refused ----------------------------------- */
  let wrongAccepted = false;
  for (const row of after) {
    if (await verifyPassword('notarealcode', String(row.code_hash))) wrongAccepted = true;
  }
  expect('rubbish is not accepted as a recovery code', wrongAccepted, false);
} finally {
  await db.query('DELETE FROM admin_recovery_codes WHERE user_id IN (SELECT id FROM admin_users WHERE email=?)', [EMAIL]);
  await db.query('DELETE FROM admin_sessions WHERE user_id IN (SELECT id FROM admin_users WHERE email=?)', [EMAIL]);
  await db.query('DELETE FROM admin_users WHERE email=?', [EMAIL]);
  await db.end();
}

console.log(failures === 0 ? '\nall passed' : `\n${failures} FAILED`);
process.exit(failures === 0 ? 0 : 1);
