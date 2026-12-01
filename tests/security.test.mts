/**
 * Structural security checks.
 *
 * These assert properties of the SOURCE rather than of one run: that
 * no money is read from a form, that every admin action checks the
 * session itself, that nothing renders user input as HTML. A runtime
 * test proves the code was right once; these fail the moment someone
 * reintroduces the shape of the bug, which is the failure mode that
 * actually happens.
 *
 *   npm test
 */
import fs from 'node:fs';
import path from 'node:path';

import { can } from '@/lib/permissions.ts';

let failures = 0;
function expect(label: string, got: unknown, want: unknown) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failures += 1;
  console.log(
    `${ok ? 'PASS' : 'FAIL'}  ${label}${ok ? '' : `  got=${JSON.stringify(got)} want=${JSON.stringify(want)}`}`,
  );
}

const ROOT = path.resolve(import.meta.dirname, '..');
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === '.next') continue;
      walk(full, out);
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

/* ==================================================================
 *  1. Authorisation: staff cannot do owner things
 * ================================================================== */

const owner = { id: 1, email: 'o@x.in', name: 'O', role: 'owner' as const };
const staff = { id: 2, email: 's@x.in', name: 'S', role: 'staff' as const };

expect('owner can manage the team', can(owner, 'team:manage'), true);
expect('staff CANNOT manage the team', can(staff, 'team:manage'), false);
expect('owner can set prices', can(owner, 'product:price'), true);
expect('staff CANNOT set prices', can(staff, 'product:price'), false);
expect('staff can still edit stock', can(staff, 'product:stock'), true);

/* An unknown permission must be refused, not accidentally allowed.
 * A matrix that defaults to true is a matrix that grants every
 * capability someone forgets to list. */
expect(
  'an unknown permission is denied for owner',
  can(owner, 'nonsense:action' as never),
  false,
);
expect(
  'an unknown permission is denied for staff',
  can(staff, 'nonsense:action' as never),
  false,
);

/* ==================================================================
 *  2. Every admin server action checks the session itself
 * ================================================================== */

const adminActionFiles = walk(path.join(ROOT, 'src/app/admin')).filter((f) =>
  /actions?\.ts$/.test(f),
);

expect('admin action files were found', adminActionFiles.length > 0, true);

const unguarded: string[] = [];
for (const file of adminActionFiles) {
  const source = fs.readFileSync(file, 'utf8');
  const rel = path.relative(ROOT, file).replace(/\\/g, '/');

  // The login action and sign-out are the two that legitimately run
  // without an existing session.
  if (rel.endsWith('login/actions.ts')) continue;
  if (source.includes('export async function signOut')) continue;

  if (!source.includes('getSessionUser')) unguarded.push(rel);
}
expect('every admin action resolves the session itself', unguarded, []);

/* ==================================================================
 *  3. The server never takes money from the browser
 * ================================================================== */

const checkout = read('src/app/checkout/actions.ts');

const MONEY_FIELDS = [
  'total',
  'totalPaise',
  'subtotal',
  'subtotalPaise',
  'price',
  'pricePaise',
  'shipping',
  'shippingPaise',
  'discount',
  'tax',
  'taxPaise',
  'amount',
];

const trusted = MONEY_FIELDS.filter((field) =>
  new RegExp(`formData\\.get\\(['"\`]${field}['"\`]\\)`, 'i').test(checkout),
);
expect('checkout reads no money from the form', trusted, []);

expect(
  'checkout prices the basket from the database',
  /getCart\(/.test(checkout) && /totals\.totalPaise/.test(checkout),
  true,
);

const cartActions = read('src/app/cart/actions.ts');
const cartTrusted = MONEY_FIELDS.filter((field) =>
  new RegExp(`formData\\.get\\(['"\`]${field}['"\`]\\)`, 'i').test(cartActions),
);
expect('add-to-cart reads no money from the form', cartTrusted, []);

/* ==================================================================
 *  4. No user input is rendered as HTML
 * ================================================================== */

const allSource = walk(path.join(ROOT, 'src'));
const htmlSinks: string[] = [];
for (const file of allSource) {
  const source = fs.readFileSync(file, 'utf8');
  if (!source.includes('dangerouslySetInnerHTML')) continue;
  const rel = path.relative(ROOT, file).replace(/\\/g, '/');

  /* Two known uses, both of fixed strings we build ourselves:
   *  - JsonLd, which JSON-stringifies our own catalogue and escapes <
   *  - the reveal bootstrap in layout.tsx, a constant with no
   *    interpolation at all
   * Anything else is new and wants a human to look at it. */
  const allowed =
    rel === 'src/components/seo/JsonLd.tsx' || rel === 'src/app/layout.tsx';
  if (!allowed) htmlSinks.push(rel);
}
expect('no new raw-HTML sinks', htmlSinks, []);

expect(
  'JsonLd escapes the script-closing sequence',
  /replace\(\/<\/g, '\\\\u003c'\)/.test(read('src/components/seo/JsonLd.tsx')),
  true,
);

/* ==================================================================
 *  5. SQL is never built by string concatenation
 * ================================================================== */

const sqlConcat: string[] = [];
for (const file of allSource) {
  const source = fs.readFileSync(file, 'utf8');
  const rel = path.relative(ROOT, file).replace(/\\/g, '/');
  // A template literal passed to sql`` is parameterised by Drizzle.
  // Raw concatenation into a query string is not.
  if (/\b(query|execute)\s*\(\s*['"`][^'"`]*\$\{/.test(source)) {
    sqlConcat.push(rel);
  }
  if (/\b(SELECT|INSERT|UPDATE|DELETE)\b[^;'"`]*['"`]\s*\+/i.test(source)) {
    sqlConcat.push(rel);
  }
}
expect('no string-built SQL', [...new Set(sqlConcat)], []);

/* ==================================================================
 *  6. Secrets never reach the browser
 * ================================================================== */

const publicEnvLeaks: string[] = [];
for (const file of allSource) {
  const source = fs.readFileSync(file, 'utf8');
  const rel = path.relative(ROOT, file).replace(/\\/g, '/');
  for (const match of source.matchAll(/process\.env\.(NEXT_PUBLIC_[A-Z0-9_]+)/g)) {
    const name = match[1]!;
    if (/SECRET|KEY|PASSWORD|TOKEN|PRIVATE/i.test(name)) {
      publicEnvLeaks.push(`${rel}: ${name}`);
    }
  }
}
expect('nothing secret is exposed through NEXT_PUBLIC_', publicEnvLeaks, []);

/* Client components must not import the secret box or the database. */
const clientLeaks: string[] = [];
for (const file of allSource) {
  const source = fs.readFileSync(file, 'utf8');
  if (!/^['"]use client['"]/m.test(source)) continue;
  const rel = path.relative(ROOT, file).replace(/\\/g, '/');
  if (/from '@\/lib\/secret-box'/.test(source)) clientLeaks.push(`${rel}: secret-box`);
  if (/from '@\/db\/client'/.test(source)) clientLeaks.push(`${rel}: db`);
}
expect('no client component imports the database or secret box', clientLeaks, []);

/* ==================================================================
 *  7. The session cookie is hardened
 * ================================================================== */

const session = read('src/lib/admin-session.ts');
expect('session cookie is httpOnly', /httpOnly:\s*true/.test(session), true);
expect('session cookie is sameSite lax', /sameSite:\s*'lax'/.test(session), true);
expect(
  'session cookie is secure in production',
  /secure:\s*process\.env\.NODE_ENV === 'production'/.test(session),
  true,
);
expect('only the hash of the token is stored', /hashToken\(token\)/.test(session), true);
expect('sessions have an idle timeout', /IDLE_HOURS/.test(session), true);
expect(
  'pending logins are refused by getSessionUser',
  /eq\(adminSessions\.pendingTotp, false\)/.test(session),
  true,
);

/* ==================================================================
 *  8. The policy text matches what the code actually does
 * ================================================================== */

const maintenance = read('src/lib/maintenance.ts');
const policies = read('src/data/policies.ts');

expect(
  'enquiry retention is implemented, not just promised',
  /ENQUIRY_RETENTION_MONTHS\s*=\s*12/.test(maintenance),
  true,
);
expect(
  'the privacy policy states the same twelve months',
  /twelve months/.test(policies),
  true,
);
expect(
  'orders are never deleted by the retention job',
  /\.delete\(orders\)/.test(maintenance),
  false,
);

console.log(failures === 0 ? '\nall passed' : `\n${failures} FAILED`);
process.exit(failures === 0 ? 0 : 1);
