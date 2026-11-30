/* ==================================================================
 *  Create or reset an admin account
 *  ------------------------------------------------------------------
 *    npm run admin:create -- you@example.com "Your Name"
 *    npm run admin:create -- you@example.com "Your Name" --role owner
 *
 *  Generates a strong password and prints it ONCE. It is never stored
 *  anywhere in readable form, so copy it into your password manager
 *  there and then.
 *
 *  Run it again for the same address to reset that password. Doing so
 *  signs the account out everywhere, which is the point of a reset.
 *
 *  To set a password yourself instead of generating one, pass it in the
 *  environment rather than as an argument - arguments end up in your
 *  shell history:
 *    ADMIN_PASSWORD='...' npm run admin:create -- you@example.com "Name"
 * ================================================================== */

import process from 'node:process';

import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/mysql2';
import mysql from 'mysql2/promise';

import * as adminSchema from '../src/db/schema/admin.ts';
import { generatePassword, hashPassword } from '../src/lib/password.ts';

const { adminSessions, adminUsers } = adminSchema;

const argv = process.argv.slice(2);

/* Accepts both "--role owner" and "--role=owner". The first form
 * arrives as two separate arguments, which an earlier version of this
 * script quietly ignored - and silently creating a weaker account than
 * you asked for is exactly the kind of bug you never notice. */
let role: 'owner' | 'staff' = 'staff';
const positional: string[] = [];

for (let i = 0; i < argv.length; i += 1) {
  const arg = argv[i]!;
  if (arg.startsWith('--role=')) {
    role = arg.slice('--role='.length) === 'owner' ? 'owner' : 'staff';
  } else if (arg === '--role') {
    role = argv[i + 1] === 'owner' ? 'owner' : 'staff';
    i += 1;
  } else if (!arg.startsWith('--')) {
    positional.push(arg);
  }
}

const email = positional[0]?.trim().toLowerCase();
const name = positional[1]?.trim() || email?.split('@')[0] || 'Admin';

if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
  console.error(
    'Usage: npm run admin:create -- you@example.com "Your Name" [--role owner]',
  );
  process.exit(1);
}

const url = process.env.DATABASE_URL;
if (!url) {
  console.error('DATABASE_URL is not set.');
  process.exit(1);
}

const password = process.env.ADMIN_PASSWORD || generatePassword(20);
const generated = !process.env.ADMIN_PASSWORD;

if (password.length < 12) {
  console.error('ADMIN_PASSWORD must be at least 12 characters.');
  process.exit(1);
}

const parsed = new URL(url);
const connection = await mysql.createConnection({
  host: parsed.hostname,
  port: parsed.port ? Number(parsed.port) : 3306,
  user: decodeURIComponent(parsed.username),
  password: decodeURIComponent(parsed.password),
  database: parsed.pathname.replace(/^\//, ''),
  timezone: 'Z',
});

const db = drizzle(connection, { schema: adminSchema, mode: 'default' });

try {
  const passwordHash = await hashPassword(password);
  const now = new Date();

  const existing = await db
    .select({ id: adminUsers.id })
    .from(adminUsers)
    .where(eq(adminUsers.email, email));

  if (existing[0]) {
    await db
      .update(adminUsers)
      .set({
        passwordHash,
        name,
        role,
        failedAttempts: 0,
        lockedUntil: null,
        deletedAt: null,
        updatedAt: now,
      })
      .where(eq(adminUsers.id, existing[0].id));

    // A password reset must invalidate every existing session.
    await db
      .delete(adminSessions)
      .where(eq(adminSessions.userId, existing[0].id));

    console.log(`Reset the password for ${email} and signed it out everywhere.`);
  } else {
    await db.insert(adminUsers).values({
      email,
      name,
      passwordHash,
      role,
      createdAt: now,
      updatedAt: now,
    });
    console.log(`Created ${email} (${role}).`);
  }

  if (generated) {
    console.log('\n  Password: ' + password + '\n');
    console.log(
      'This is shown once and is not recoverable. Put it in your password\n' +
        'manager now; run this command again to set a new one.',
    );
  } else {
    console.log('\nPassword set from ADMIN_PASSWORD.');
  }
  console.log('\nSign in at /admin/login');
} catch (error) {
  console.error('Failed:', error);
  process.exitCode = 1;
} finally {
  await connection.end();
}
