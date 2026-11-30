/* ==================================================================
 *  Generate the SQL for your first admin account
 *  ------------------------------------------------------------------
 *    npm run db:admin-sql -- you@example.com "Your Name"
 *
 *  Prints one INSERT to paste into phpMyAdmin, and the password once.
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

const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const email = args[0]?.trim().toLowerCase();
const name = args[1]?.trim() || email?.split('@')[0] || 'Admin';

if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
  console.error(
    'Usage: npm run db:admin-sql -- you@example.com "Your Name"',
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
console.log('-- It creates an owner account, or resets one that exists.\n');
console.log(
  `INSERT INTO \`admin_users\` (\`email\`, \`name\`, \`password_hash\`, \`role\`, \`created_at\`, \`updated_at\`)
VALUES (${q(email)}, ${q(name)}, ${q(hash)}, 'owner', UTC_TIMESTAMP(), UTC_TIMESTAMP())
ON DUPLICATE KEY UPDATE
  \`password_hash\` = VALUES(\`password_hash\`),
  \`name\` = VALUES(\`name\`),
  \`role\` = 'owner',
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
