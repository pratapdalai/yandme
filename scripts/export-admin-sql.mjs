/* ==================================================================
 *  Generate the SQL for an admin account
 *  ------------------------------------------------------------------
 *    npm run db:admin-sql -- you@example.com "Your Name"
 *    npm run db:admin-sql -- them@example.com "Their Name" --role staff
 *
 *  Prints two statements to paste into phpMyAdmin - an upsert of the
 *  account, then a delete of its sessions - and the password once.
 *  Run BOTH: the second is what signs the account out everywhere, so
 *  a reset actually takes away the access it was meant to.
 *
 *  Defaults to owner, because the first account this script ever makes
 *  has to be able to do everything - there is nobody else to grant it.
 *  Everyone after that should be `--role staff` unless they genuinely
 *  need to change prices and erase customer data.
 *
 *  On an address that already exists it resets the password and leaves
 *  the role as it is. Only an explicit --role changes a role, so using
 *  this to get a locked-out colleague back in cannot quietly promote
 *  them, and cannot demote your last owner either.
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

const USAGE =
  'Usage: npm run db:admin-sql -- you@example.com "Your Name" [--role staff]';

function usage(problem) {
  console.error(problem);
  console.error(USAGE);
  process.exit(1);
}

/* Accepts both "--role staff" and "--role=staff", and REFUSES anything
 * it does not recognise.
 *
 * scripts/create-admin.mts starts from `staff` and makes owner the
 * opt-in, so its `=== 'owner' ? ... : 'staff'` falls back to the weaker
 * role. This script has to default to owner - the first account it ever
 * makes has nobody to grant it anything - which inverts that fallback:
 * the same idiom here resolves every value it fails to recognise to the
 * STRONGER role. "--role Staff", "--rol staff" and a bare "--role" all
 * used to print an owner account while the operator read the word staff
 * in their own command.
 *
 * So the role is not normalised, it is validated. An unrecognised value
 * or an unknown flag stops the script rather than picking for you. */
const argv = process.argv.slice(2);

const DEFAULT_ROLE = 'owner';
let role = DEFAULT_ROLE;
/* Whether the role was ASKED for, which decides below whether an
 * existing account's role is rewritten or left alone. */
let roleGiven = false;
const positional = [];

for (let i = 0; i < argv.length; i += 1) {
  const arg = argv[i];

  if (arg === '--role' || arg.startsWith('--role=')) {
    // "--role x" consumes the next argument; "--role=x" carries its own.
    const value = arg === '--role' ? argv[(i += 1)] : arg.slice('--role='.length);

    if (value !== 'owner' && value !== 'staff') {
      usage(
        `--role must be exactly "owner" or "staff", not ${
          value === undefined || value === '' ? '(nothing)' : `"${value}"`
        }.`,
      );
    }
    role = value;
    roleGiven = true;
  } else if (arg.startsWith('--')) {
    /* A misspelled flag used to be dropped while its value fell through
     * into the positionals - "--rol staff" made "staff" the person's
     * name - so an unknown flag is an error, not something to ignore. */
    usage(`Unknown option ${arg}.`);
  } else {
    positional.push(arg);
  }
}

const email = positional[0]?.trim().toLowerCase();

if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
  usage(
    email
      ? `"${email}" does not look like an email address.`
      : 'Give the email address for the account.',
  );
}

/* Both values have to fit their columns, or MySQL rejects the paste
 * under strict mode - and it does that AFTER the one-time password
 * below has been printed, with the hash in the statement as its only
 * other copy. The two are handled differently on purpose.
 *
 * email is varchar(255) and is the UNIQUE key the login form matches
 * on, so it is REFUSED rather than clamped. Shortening it would
 * quietly create an account at an address nobody can sign in with,
 * and the DELETE below would aim at that prefix rather than at the
 * person. An address this long is a mistake, not a preference. */
if (email.length > 255) {
  usage(
    `That email address is ${email.length} characters; the column holds 255.`,
  );
}

/* name is varchar(120), and here clamping IS right: it is a label,
 * not an identity, and team/actions.ts clamps it the same way. Said
 * out loud rather than done silently - someone should know their
 * colleague's name was shortened. */
const rawName = positional[1]?.trim() || email.split('@')[0] || 'Admin';
const name = rawName.slice(0, 120);
if (name !== rawName) {
  console.error(
    `Note: the name was ${rawName.length} characters and has been ` +
      'shortened to 120, the width of the column.',
  );
}

const password = process.env.ADMIN_PASSWORD || generatePassword(16);
if (password.length < 12) {
  console.error('ADMIN_PASSWORD must be at least 12 characters.');
  process.exit(1);
}

const hash = await hashPassword(password);

/* Escaped by hand rather than through a driver, since nothing is
 * connecting to a database here.
 *
 * TWO characters matter, not one. A quote ends the string, and under
 * MySQL's DEFAULT sql_mode a backslash escapes whatever follows it -
 * so a name ending in one emitted 'Back\', where the backslash ate
 * the closing quote and the entire paste became a syntax error. That
 * surfaces in phpMyAdmin AFTER the one-time password has been printed,
 * and the hash in this statement is the only other copy of it, so a
 * stray keystroke in a name cost the operator the password.
 *
 * Of the four values interpolated below, only `role` is constrained to
 * a known set. `name` is whatever was typed, and the email regex
 * admits a backslash as well - so neither can be assumed clean.
 *
 * Backslashes are doubled before quotes, so a doubled quote is never
 * re-escaped. A server running NO_BACKSLASH_ESCAPES stores one extra
 * backslash instead, which is the harmless direction to be wrong in. */
const q = (value) =>
  `'${value.replace(/\\/g, '\\\\').replace(/'/g, "''")}'`;

/* The role is rewritten ONLY when it was asked for.
 *
 * Resetting a password is the main reason to run this against an
 * account that already exists, and that is not a statement about who
 * they are: an unqualified run used to rewrite the role anyway, so
 * recovering a locked-out staff account promoted it, and
 * "--role staff" against the last owner demoted them past the "there
 * has to be at least one owner" guard the Team page enforces. The
 * in-app reset (team/actions.ts) never touches `role` either. */
const updates = [
  '`password_hash` = VALUES(`password_hash`)',
  '`name` = VALUES(`name`)',
  ...(roleGiven ? [`\`role\` = ${q(role)}`] : []),
  '`failed_attempts` = 0',
  '`locked_until` = NULL',
  '`deleted_at` = NULL',
  '`updated_at` = UTC_TIMESTAMP()',
];

console.log('\n-- Paste this into phpMyAdmin, with your database selected.');
console.log(
  `-- It creates ${role === 'owner' ? 'an owner' : 'a staff'} account, ` +
    'or resets the password of one that exists',
);
console.log(
  roleGiven
    ? `-- and sets its role to ${role},`
    : '-- and leaves its role alone (pass --role to change that),',
);
console.log('-- then signs that account out everywhere.\n');
console.log(
  `INSERT INTO \`admin_users\` (\`email\`, \`name\`, \`password_hash\`, \`role\`, \`created_at\`, \`updated_at\`)
VALUES (${q(email)}, ${q(name)}, ${q(hash)}, ${q(role)}, UTC_TIMESTAMP(), UTC_TIMESTAMP())
ON DUPLICATE KEY UPDATE
  ${updates.join(',\n  ')};`,
);

/* A password reset has to end every session that account already has.
 *
 * Both other ways into this - scripts/create-admin.mts and the Team
 * page's reset - delete them, and say in a comment why: whoever
 * prompted the reset keeps the access it was meant to take away. This
 * script skipped it, which mattered more once its header started
 * offering it as the way back in when nobody can sign in. Changing the
 * password while the intruder's cookie stays valid for up to its
 * seven-day life is not a recovery.
 *
 * Runs second so the row is certainly there for the subquery to find.
 * On a brand new account it matches nothing, which is the correct
 * no-op rather than a condition worth branching on. Note this reads
 * admin_users while deleting from admin_sessions - two different
 * tables, so MySQL's "can't specify target table" rule does not
 * apply. */
console.log(
  `\nDELETE FROM \`admin_sessions\`
WHERE \`user_id\` = (SELECT \`id\` FROM \`admin_users\` WHERE \`email\` = ${q(email)});`,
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
