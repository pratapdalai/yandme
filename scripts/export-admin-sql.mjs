/* ==================================================================
 *  Generate the SQL for an admin account
 *  ------------------------------------------------------------------
 *    npm run db:admin-sql -- you@example.com "Your Name"
 *    npm run db:admin-sql -- them@example.com "Their Name" --role staff
 *
 *  Prints one INSERT to paste into phpMyAdmin, and the password once.
 *
 *  Defaults to owner, because the first account this script ever makes
 *  has to be able to do everything - there is nobody else to grant it.
 *  Everyone after that should be `--role staff` unless they genuinely
 *  need to change prices and erase customer data.
 *
 *  Once ONE owner can sign in, Admin -> Team is the better tool for
 *  this: it picks the role, shows the password on screen and writes an
 *  audit entry. This script is for the account that comes first, or
 *  for getting back in when nobody can.
 *
 *  This exists for hosts with no shell. Where you DO have one,
 *  `npm run admin:create` is better: it talks to the database directly
 *  and nothing sensitive is written to a file.
 *
 *  The password is hashed here, never stored in the SQL in readable
 *  form. Set your own with ADMIN_PASSWORD rather than passing it as an
 *  argument - arguments end up in your shell history.
 * ================================================================== */

import process from 'node:process';

import { generatePassword, hashPassword } from '../src/lib/password.ts';

/* Accepts both "--role staff" and "--role=staff". The first form
 * arrives as two separate arguments, and the previous version of this
 * filter dropped only the "--role" and kept "staff" as a positional -
 * so it became the person's NAME and the role stayed owner. Silently
 * creating a stronger account than you asked for is the worse half of
 * that bug. Same parser as scripts/create-admin.mts, deliberately. */
const argv = process.argv.slice(2);

let role = 'owner';
const positional = [];

for (let i = 0; i < argv.length; i += 1) {
  const arg = argv[i];
  if (arg.startsWith('--role=')) {
    role = arg.slice('--role='.length) === 'staff' ? 'staff' : 'owner';
  } else if (arg === '--role') {
    role = argv[i + 1] === 'staff' ? 'staff' : 'owner';
    i += 1;
  } else if (!arg.startsWith('--')) {
    positional.push(arg);
  }
}

const email = positional[0]?.trim().toLowerCase();
const name = positional[1]?.trim() || email?.split('@')[0] || 'Admin';

if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
  console.error(
    'Usage: npm run db:admin-sql -- you@example.com "Your Name" [--role staff]',
  );
  process.exit(1);
}

const password = process.env.ADMIN_PASSWORD || generatePassword(16);
if (password.length < 12) {
  console.error('ADMIN_PASSWORD must be at least 12 characters.');
  process.exit(1);
}

const hash = await hashPassword(password);

// Escaped by hand rather than through a driver, since nothing is
// connecting to a database here. Both values are already constrained
// above, and a quote is the only character that could break out.
const q = (value) => `'${value.replace(/'/g, "''")}'`;

console.log('\n-- Paste this into phpMyAdmin, with your database selected.');
console.log(
  `-- It creates ${role === 'owner' ? 'an owner' : 'a staff'} account, ` +
    'or resets one that exists.\n',
);
console.log(
  `INSERT INTO \`admin_users\` (\`email\`, \`name\`, \`password_hash\`, \`role\`, \`created_at\`, \`updated_at\`)
VALUES (${q(email)}, ${q(name)}, ${q(hash)}, ${q(role)}, UTC_TIMESTAMP(), UTC_TIMESTAMP())
ON DUPLICATE KEY UPDATE
  \`password_hash\` = VALUES(\`password_hash\`),
  \`name\` = VALUES(\`name\`),
  \`role\` = ${q(role)},
  \`failed_attempts\` = 0,
  \`locked_until\` = NULL,
  \`deleted_at\` = NULL,
  \`updated_at\` = UTC_TIMESTAMP();`,
);

/* Everything after the statement is a comment too.
 *
 * It was not, and pasting the whole output into phpMyAdmin made it try
 * to run "Password: ..." as SQL. Output that is meant to be pasted
 * somewhere has to be valid in its entirety, not just in the part the
 * author was thinking about. */
console.log(`\n-- Sign in at /admin/login as ${email}`);
console.log(`-- Password: ${password}`);
console.log('-- Shown once and not recoverable - the SQL above holds only');
console.log('-- the hash. Put it in your password manager now.');

// Printed on stderr so it stays out of a redirect into a .sql file.
console.error(`\nPassword: ${password}\n`);
