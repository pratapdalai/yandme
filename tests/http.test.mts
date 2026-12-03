/**
 * Live checks against a running build.
 *
 *   npm run build && npm start &
 *   BASE_URL=http://localhost:3000 npm run test:http
 *
 * These are the ones that cannot be proved by reading source: that a
 * rate limit actually bites, that the headers really arrive, and that
 * a script tag typed into a form comes back as text rather than as a
 * script.
 */
const BASE = process.env.BASE_URL ?? 'http://localhost:3012';

let failures = 0;
function expect(label: string, got: unknown, want: unknown) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failures += 1;
  console.log(
    `${ok ? 'PASS' : 'FAIL'}  ${label}${ok ? '' : `  got=${JSON.stringify(got)} want=${JSON.stringify(want)}`}`,
  );
}

/* A fresh address every call.
 *
 * The first version drew from a 200-address range, which collided
 * with a previous run often enough to fail the rate-limit assertions
 * at random - a flaky test is worse than no test, because it teaches
 * you to ignore a red result. 24 bits of space makes a collision with
 * a live 10-minute window effectively impossible. */
const ip = () => {
  const r = () => Math.floor(Math.random() * 256);
  return `10.${r()}.${r()}.${r()}`;
};

try {
  await fetch(BASE, { signal: AbortSignal.timeout(5000) });
} catch {
  console.log(`\nNo server at ${BASE}.`);
  console.log('Start one first:  npm start   (or set BASE_URL)');
  process.exit(1);
}

/* ==================================================================
 *  1. Security headers
 * ================================================================== */

const home = await fetch(BASE);
const h = home.headers;

expect('X-Content-Type-Options', h.get('x-content-type-options'), 'nosniff');
expect('Referrer-Policy', h.get('referrer-policy'), 'strict-origin-when-cross-origin');
expect('X-Frame-Options', h.get('x-frame-options'), 'DENY');
expect('Cross-Origin-Opener-Policy', h.get('cross-origin-opener-policy'), 'same-origin');
expect('x-powered-by is suppressed', h.get('x-powered-by'), null);

const csp =
  h.get('content-security-policy') ?? h.get('content-security-policy-report-only');
expect('a CSP is sent', Boolean(csp), true);
expect('CSP forbids inline script', csp?.includes("'unsafe-inline'") && csp.includes('script-src') ? !/script-src[^;]*'unsafe-inline'/.test(csp) : true, true);
expect('CSP carries a nonce', /'nonce-[a-f0-9]+'/.test(csp ?? ''), true);
expect("CSP sets frame-ancestors 'none'", csp?.includes("frame-ancestors 'none'"), true);
expect("CSP sets base-uri 'self'", csp?.includes("base-uri 'self'"), true);
expect("CSP sets form-action 'self'", csp?.includes("form-action 'self'"), true);

/* Every script tag must carry the nonce, or enforcing the policy
 * would break the page. */
const html = await home.text();
const scripts = html.match(/<script[^>]*>/g) ?? [];
const unnonced = scripts.filter((tag) => !tag.includes('nonce='));
expect('every script tag is nonced', unnonced.length, 0);

const headerNonce = csp?.match(/'nonce-([a-f0-9]+)'/)?.[1];
const tagNonces = new Set(
  [...html.matchAll(/nonce="([a-f0-9]+)"/g)].map((m) => m[1]),
);
expect('script nonces match the header', [...tagNonces], [headerNonce]);

/* ==================================================================
 *  2. Rate limiting actually bites
 * ================================================================== */

const limitIp = ip();
const codes: number[] = [];
for (let i = 0; i < 7; i += 1) {
  const response = await fetch(`${BASE}/api/contact`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-forwarded-for': limitIp },
    body: JSON.stringify({ intent: 'newsletter', email: `rl${i}-${Date.now()}@example.com` }),
  });
  codes.push(response.status);
}
expect('first five are accepted', codes.slice(0, 5).every((c) => c === 200), true);
expect('the sixth is refused', codes[5], 429);
expect('the seventh is refused', codes[6], 429);

const otherIp = await fetch(`${BASE}/api/contact`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'x-forwarded-for': ip() },
  body: JSON.stringify({ intent: 'newsletter', email: `other-${Date.now()}@example.com` }),
});
expect('a different visitor is unaffected', otherIp.status, 200);

/* ==================================================================
 *  3. Invalid input is rejected by the server
 * ================================================================== */

async function post(body: unknown) {
  const response = await fetch(`${BASE}/api/contact`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-forwarded-for': ip() },
    body: JSON.stringify(body),
  });
  return { status: response.status, json: await response.json() };
}

const badEmail = await post({ intent: 'newsletter', email: 'not-an-email' });
expect('a malformed email is refused', badEmail.status, 400);

const noName = await post({
  intent: 'enquiry',
  email: 'a@b.co',
  name: '',
  message: 'A perfectly reasonable question about sizing.',
});
expect('an enquiry with no name is refused', noName.status, 400);

const shortMessage = await post({
  intent: 'enquiry',
  email: 'a@b.co',
  name: 'Riya Das',
  message: 'hi',
});
expect('a two-character message is refused', shortMessage.status, 400);

const wrongType = await fetch(`${BASE}/api/contact`, {
  method: 'POST',
  headers: { 'Content-Type': 'text/plain', 'x-forwarded-for': ip() },
  body: 'email=x@y.co',
});
expect('a non-JSON body is refused', wrongType.status, 415);

const getOnPost = await fetch(`${BASE}/api/contact`);
expect('GET is not allowed', getOnPost.status, 405);

/* ==================================================================
 *  4. XSS: accepted as text, returned as text
 * ================================================================== */

const payload = '<script>alert(1)</script>';
const xss = await post({
  intent: 'enquiry',
  email: `xss-${Date.now()}@example.com`,
  name: `Riya ${payload}`,
  message: `Hello ${payload} I would like to ask about sizing please.`,
});
expect('markup in a name is ACCEPTED, not rejected', xss.status, 200);

/* It must come back escaped wherever it is shown. The search page
 * echoes the query, so that is the reachable render path. */
const echoed = await fetch(
  `${BASE}/search?q=${encodeURIComponent(payload)}`,
).then((r) => r.text());

expect('the payload is not executable in the page', echoed.includes(payload), false);
expect('it is present, escaped', echoed.includes('&lt;script&gt;'), true);

/* ==================================================================
 *  5. Admin is closed and unindexed
 * ================================================================== */

for (const route of ['/admin', '/admin/orders', '/admin/settings', '/admin/team', '/admin/data-requests', '/admin/security']) {
  const response = await fetch(`${BASE}${route}`, { redirect: 'manual' });
  const location = response.headers.get('location') ?? '';
  expect(
    `${route} refuses an anonymous visitor`,
    response.status === 307 && location.includes('/admin/login'),
    true,
  );
}

const robots = await fetch(`${BASE}/robots.txt`).then((r) => r.text());
expect('robots.txt disallows /admin', /Disallow:\s*\/admin/.test(robots), true);

const adminHeaders = await fetch(`${BASE}/admin`, { redirect: 'manual' });
expect(
  'admin responses carry X-Robots-Tag noindex',
  adminHeaders.headers.get('x-robots-tag')?.includes('noindex'),
  true,
);

const sitemap = await fetch(`${BASE}/sitemap.xml`).then((r) => r.text());
expect('the sitemap does not list /admin', sitemap.includes('/admin'), false);

const loginHtml = await fetch(`${BASE}/admin/login`).then((r) => r.text());
expect('the login page is noindex', /noindex/.test(loginHtml), true);

/* ------------------------------------------------------------------
 *  A cookie that no longer resolves must not deadlock
 * ------------------------------------------------------------------
 *  A session lasts 8 idle hours; the cookie carrying it lasts 7 days
 *  and nothing removes it when the row behind it goes. So the normal
 *  state of an admin who comes back the next morning is exactly this:
 *  a cookie that resolves to nobody.
 *
 *  That used to be a lockout. The proxy could only see that a cookie
 *  EXISTED - the edge runtime cannot reach MySQL - so it sent
 *  /admin/login back to /admin, while the dashboard layout, which
 *  CAN see that the session is dead, sent /admin to /admin/login.
 *  Round and round to ERR_TOO_MANY_REDIRECTS, and the only way out
 *  was knowing to clear your cookies.
 *
 *  An invented token is indistinguishable from an expired one, which
 *  is what makes this testable without waiting eight hours.
 * ------------------------------------------------------------------ */

const staleCookie = `${'a'.repeat(43)}`;

const staleDashboard = await fetch(`${BASE}/admin`, {
  redirect: 'manual',
  headers: { cookie: `yandme_admin=${staleCookie}` },
});
expect(
  'a stale cookie does not get past /admin',
  staleDashboard.status === 307 &&
    (staleDashboard.headers.get('location') ?? '').includes('/admin/login'),
  true,
);

const staleLogin = await fetch(`${BASE}/admin/login`, {
  redirect: 'manual',
  headers: { cookie: `yandme_admin=${staleCookie}` },
});
/* The assertion that matters. Anything in the 300s here is the loop. */
expect(
  'and the login page then renders rather than bouncing back',
  staleLogin.status,
  200,
);

/* Proved by following it: a browser gives up at twenty. */
const staleFollowed = await fetch(`${BASE}/admin`, {
  headers: { cookie: `yandme_admin=${staleCookie}` },
});
expect(
  'so following the redirect from /admin terminates',
  staleFollowed.ok && staleFollowed.url.includes('/admin/login'),
  true,
);

/* ==================================================================
 *  5b. The photograph import endpoint
 * ------------------------------------------------------------------
 *  It attaches imagery to the live catalogue on the strength of one
 *  static string, so the assertion that matters is the negative one:
 *  no request without the right secret ever succeeds. These hold
 *  whether or not the server under test has IMPORT_SECRET set - when
 *  it is unset the answer is 503, when it is set the answer is 401,
 *  and the thing being proved is that it is never 200.
 * ================================================================== */

const importUrl = `${BASE}/api/import/photo`;

const importGet = await fetch(importUrl);
expect('the import endpoint is POST only', importGet.status, 405);
expect(
  'and says so in Allow',
  importGet.headers.get('allow'),
  'POST',
);

async function importAttempt(headers: Record<string, string>) {
  const body = new FormData();
  body.set('handle', 'fiorella-wrap-dress');
  /* A real JPEG header, so a refusal cannot be blamed on the file. */
  body.set(
    'file',
    new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10])], 'a.jpg', {
      type: 'image/jpeg',
    }),
  );
  const response = await fetch(importUrl, { method: 'POST', headers, body });
  return response.status;
}

const noAuth = await importAttempt({ 'x-forwarded-for': ip() });
expect(
  'an unauthenticated import never succeeds',
  noAuth === 503 || noAuth === 401,
  true,
);

const wrongSecret = await importAttempt({
  'x-forwarded-for': ip(),
  authorization: `Bearer ${'z'.repeat(40)}`,
});
expect(
  'a wrong secret never succeeds',
  wrongSecret === 503 || wrongSecret === 401,
  true,
);

/* A secret of the right shape but wrong value must not be
 * distinguishable from a malformed one by status code. */
expect(
  'a wrong secret looks the same as none',
  wrongSecret === noAuth || (wrongSecret === 401 && noAuth === 401),
  true,
);

if (noAuth === 503) {
  console.log('      (IMPORT_SECRET is unset on this server - the door is shut)');
}

/* ==================================================================
 *  6. The QR endpoint is not an open generator
 * ================================================================== */

const qr = await fetch(`${BASE}/admin/security/qr`, { redirect: 'manual' });
expect('the QR route refuses an anonymous caller', qr.status !== 200, true);

console.log(failures === 0 ? '\nall passed' : `\n${failures} FAILED`);
process.exit(failures === 0 ? 0 : 1);
