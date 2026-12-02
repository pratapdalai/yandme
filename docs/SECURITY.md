# Security and privacy: what was done

Covers the hardening work across six rounds. Written for whoever runs
or inherits this shop — not for a compliance file.

**Read first:** this site is harder to attack than it was. It is not
"secure", because nothing is. What follows is what was found, what was
fixed, what was deliberately left, and what only the owner can do.

---

## How to check it still works

```bash
npm run typecheck      # types
npm test               # 81 checks, no database or server needed
npm run test:db        # 26 checks against the real database
npm start &            # then, in another terminal:
npm run test:http      # 36 checks against a running build
```

**143 checks.** They are not decorative: three of them caught real bugs
during the work, listed below.

---

## What was already right

Worth stating, because the table below is all problems:

- Passwords hashed with scrypt (N=2¹⁵, r=8, p=2), parameters embedded
  so they can be raised later without invalidating existing hashes.
- Admin sessions resolved against the database on **every** request.
  Only the SHA-256 of the cookie is stored, so reading the table does
  not let you mint a cookie.
- **The price always comes from the database.** No money value is ever
  read from the browser — tested structurally so it stays that way.
- Stock held with `SELECT … FOR UPDATE`, so two people cannot buy the
  last piece.
- Every query through Drizzle. No string-built SQL anywhere.
- Uploads re-encoded through sharp (strips EXIF), path-traversal-safe.
- Payment credentials encrypted with AES-256-GCM, key in the
  environment, never in the database.
- No card numbers are stored. Payment is confirmed outside the site.

---

## Found and fixed

| # | Problem | Severity | Fixed in |
|---|---|---|---|
| 1 | No idempotency on order creation — a double tap could place two orders | High | Round 1 |
| 2 | Rate limiting was an in-process `Map` on one route: lost on restart, not shared between instances | High | Round 1 |
| 3 | Login lockout was per-account only — password spraying across many accounts was uncounted, and a known email could be locked deliberately | Medium-High | Round 1 |
| 4 | No Content-Security-Policy, no HSTS, no COOP | Medium-High | Round 2 |
| 5 | No schema validation; inputs checked ad hoc | Medium | Round 3 |
| 6 | No two-factor authentication | Medium | Round 4 |
| 7 | Sessions had one 7-day expiry: no idle timeout, no rotation on login | Medium | Round 3 |
| 8 | `serverActions.allowedOrigins` unset | Medium | Round 2 |
| 9 | No environment validation — a missing secret failed mid-request | Low-Medium | Round 2 |
| 10 | `robots.txt` did not disallow `/admin`, and nothing set `X-Robots-Tag` | Low | Round 6 |
| 11 | Privacy policy promised 12-month enquiry deletion that nothing performed | Medium | Round 5 |
| 12 | No route for data access/erasure requests (DPDP Act) | Medium | Round 5 |
| 13 | Newsletter consent was not separable from ordering | Medium | Round 5 |
| 14 | No `security.txt` | Low | Round 6 |

### Bugs introduced during the work, and caught

Listed because they are the honest record, and because each was caught
by a check rather than by luck:

- **An em-dash sweep corrupted two SQL expressions.** `SUM(a — b)` is a
  syntax error TypeScript cannot see. It would have broken cart stock
  maths and the maintenance job. Caught by reading the diff.
- **The environment validator demanded 64 hex characters for
  `SECRETS_KEY`.** Real keys are 44-character base64, which
  `secret-box.ts` accepts. It would have refused to boot the live site
  while holding a perfectly good key. Caught by the server failing to
  start locally.
- **The two-factor pending login first reused the session cookie.** The
  edge proxy cannot reach the database, so it would have bounced
  between `/admin` and `/admin/login` for ever. Caught before shipping;
  fixed with a separate cookie.

---

## What was deliberately not done

Each of these is a choice, not an oversight.

**Redis for rate limiting.** Counters live in MySQL instead. One fewer
vendor, one fewer account, no new bill, and fast enough by orders of
magnitude at this traffic. `src/lib/rate-limit.ts` is the only file
that would change.

**Cloudflare Turnstile.** The honeypot plus the rate limiter handles
the spam this site actually receives. Turnstile is free but adds a
third-party script on every page carrying it, needs an exception
carving out of the CSP, and has no uptime guarantee on the free plan.
Revisit when junk enquiries start arriving.

**argon2id.** scrypt was kept. Every argon2 package for Node is a
native module, and Hostinger's build container has a glibc too old for
prebuilt native binaries — the exact problem that broke the first two
deploys. scrypt at these parameters is on OWASP's acceptable list.

**CSP is Report-Only by default.** Set `CSP_ENFORCE=true` to enforce.
Shipping a policy straight to enforcing is how a site goes blank for
everyone at once. Enforcing mode has been tested: all pages load, all
scripts carry the nonce.

---

## What remains

| Gap | Why it is still open |
|---|---|
| 4 moderate `npm audit` findings | All in `drizzle-kit`, a devDependency. See below. |
| No Dependabot/Renovate, no CI audit step | Needs a GitHub Actions workflow. Worth adding. |
| Breach notification deadlines | Marked TODO in `docs/INCIDENT-RESPONSE.md`. Sources disagree and we could not verify against the Gazette text. **A lawyer must confirm.** |
| Statutory footer details | `registeredAddress`, `grievanceOfficer` and `gstin` are empty in `src/config/site.ts`. The footer omits the lines rather than faking them. **Indian e-commerce rules require these to be displayed.** |
| Database encryption at rest | A Hostinger setting, not a code change. |
| Tested backup restore | Nobody has restored a backup. An untested backup is a guess. |
| Field-level form errors | Validation returns one message at a time. Correct, just not ideal. |
| Customer accounts | None exist. Guest checkout only. This is why the wishlist is device-local. |

---

## How to read an `npm audit` report

Two commands, and they answer different questions:

```
npm run audit        # production only - this is the one that matters
npm run audit:all    # everything, including tools that never deploy
```

`npm audit` with no arguments counts build and test tooling. Hostinger
runs a plain `npm install`, so it **does** receive those packages — the
deploy log carries the `@esbuild-kit` deprecation warnings, which only
reach it through `drizzle-kit`, and reports the same 4 moderate
findings as the full tree rather than the 0 of the production one.

What makes them harmless is therefore reachability, not absence:
nothing on that server ever starts esbuild's dev server, runs
drizzle-kit or launches Lighthouse. A long report from the plain
command can sit on top of a production tree with nothing wrong with
it, and that is the situation here.

As of 1 December 2026: **production 0, full tree 4 moderate.**

### The 4 that remain, and why they stay

All four are one chain: `drizzle-kit` → `@esbuild-kit/esm-loader` →
`@esbuild-kit/core-utils` → `esbuild@0.18.20`.

The advisory against that esbuild is GHSA-67mh-4wv8-2f99: its
**development server** sets a permissive CORS header, so any website
can read what the dev server serves. `drizzle-kit` uses esbuild to
compile `drizzle.config.ts`. It never starts a dev server, so the
vulnerable path is not reached.

**Do not take npm's suggested fix.** It prints:

> `fix available via npm audit fix --force` → `drizzle-kit@0.18.1`

`drizzle-kit@0.18.1` was published in **September 2021**. Installing it
would replace the current migration tool with a four-year-old one that
does not understand this project's config or schema format, and the
migration workflow would stop working. npm prints this whenever no
real fix exists, because it looks only for *some* version without the
advisory, not a sensible one.

`drizzle-kit@0.31.11` is the newest release and still carries the
`@esbuild-kit` packages, which are deprecated and merged into `tsx`.
There is no version to upgrade to. Note that drizzle-kit already
depends on a current `esbuild@0.25` and on `tsx` directly; the old
copy appears to be a vestigial dependency.

Forcing it with an npm `override` was tried and rejected:
`@esbuild-kit/core-utils@3.3.2` is built against the esbuild 0.18 API,
and breaking the tool that generates migrations — to close a dev-server
hole in a dev server that is never started — is a bad trade. Revisit
when drizzle-kit drops the dependency upstream.

---

## Only the owner can do these

- [ ] **Set `SECRETS_KEY` in hPanel**, and write it down somewhere
      offline. If it exists only in hPanel and hPanel is lost, every
      stored payment credential is unrecoverable.
- [ ] **Set `MAINTENANCE_SECRET` and `REVALIDATE_SECRET`** in hPanel.
      Until then the endpoints they protect stay disabled.
- [ ] **Turn on two-factor** for every admin account: Admin → Security.
- [ ] **Turn on two-factor** for Hostinger, the domain registrar and
      GitHub. The strongest site in the world does not survive a
      hijacked hosting account.
- [ ] **Fill in the statutory details** in `src/config/site.ts`:
      registered address, GSTIN, grievance officer.
- [ ] **Have a lawyer confirm** the breach-notification section of
      `docs/INCIDENT-RESPONSE.md`, and the privacy policy.
- [ ] **Restore a database backup** once, to prove it works.
- [ ] **Set `CSP_ENFORCE=true`** after watching the browser console on
      the live site for a few days.
- [ ] **Confirm HTTPS works on every subdomain** before the HSTS header
      reaches real visitors. Once a browser sees it, plain `http://` is
      refused for two years and that cannot be undone.
- [ ] **Rotate the admin password** that was shared in plain text
      during setup.

---

## Where things live

| What | Where |
|---|---|
| Rate limits and their policy | `src/lib/rate-limit.ts` |
| Input schemas | `src/lib/validation.ts` |
| Security headers and CSP | `src/lib/security-headers.ts`, `src/proxy.ts` |
| Environment checks | `src/lib/env.ts`, run from `src/instrumentation.ts` |
| Sessions | `src/lib/admin-session.ts` |
| Two-factor | `src/lib/totp.ts`, `src/lib/two-factor.ts` |
| Encryption at rest | `src/lib/secret-box.ts` |
| Permissions | `src/lib/permissions.ts` |
| Retention and cleanup | `src/lib/maintenance.ts` |
| Data requests | `src/app/privacy-request/`, `src/app/admin/(dashboard)/data-requests/` |
| Incident plan | `docs/INCIDENT-RESPONSE.md` |
