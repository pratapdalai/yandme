# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

The You & Me storefront (`yandm.in`): Next.js 16 App Router + React 19 + Tailwind 4 + Drizzle ORM over
MariaDB/MySQL, deployed to Hostinger's Node.js hosting from `main`. Orders are taken over WhatsApp —
product pages build a `wa.me` link with the piece, style code, size and price written into the message —
with a Razorpay checkout path alongside it.

`AGENTS.md` (written and re-added by `next dev`) requires reading the relevant guide in
`node_modules/next/dist/docs/` before writing code: this Next version's conventions differ from older
ones. One consequence is already visible here — the per-request middleware is `src/proxy.ts`, not
`middleware.ts`.

`README.md` is the operator's manual (adding products, replacing imagery, Hostinger setup, phpMyAdmin
routes for a shell-less deploy). `docs/DATA-MODEL.md` is the full schema design including unbuilt phases;
`docs/SECURITY.md` records what was hardened and what deliberately was not; `docs/INCIDENT-RESPONSE.md`
is the data-breach runbook.

## Commands

```bash
npm run dev            # localhost:3000
npm run build          # production build — next build --webpack (see below)
npm start              # serve the production build
npm run typecheck      # tsc --noEmit
```

`build` pins webpack on purpose: Next 16 defaults to Turbopack, which needs more memory than Hostinger's
shared build container has. `npm run build:turbo` is the Turbopack variant, for local use only.

**The build needs a reachable database.** Product, collection, shop and search pages are pre-rendered
from the catalogue, so `next build` fails without `DATABASE_URL` (or the `DB_*` variables).

### Tests

Three tiers, by what they need to run. Each test file is a plain script that prints `PASS`/`FAIL` lines
and exits non-zero — not `node:test`.

```bash
npm test               # pure logic: validation, totp, security. No database, no server.
npm run test:db        # two-factor, erasure. Needs DATABASE_URL.
npm run test:http      # needs `npm start` running in another terminal.
npm run test:all       # typecheck + test + test:db
```

Run one file directly — `tests/register.mjs` installs the loader that resolves the `@/` alias and stubs
`server-only` so bare node can execute a `.mts` file:

```bash
node --import ./tests/register.mjs tests/validation.test.mts
node --env-file-if-exists=.env.local --import ./tests/register.mjs tests/erasure.test.mts
```

Playwright covers responsive layout and starts its own **production** server on port 3100 (deliberately
not `next dev`, whose overlay and unminified CSS make layout measurements meaningless):

```bash
npx playwright test                              # tests/responsive.spec.ts
npx playwright test -g "header"                  # one test
node tests/lighthouse.mjs                        # mobile Lighthouse, needs npm start running
```

### Database

```bash
npm run db:generate    # schema change -> new .sql in /drizzle (commit it)
npm run db:migrate     # apply pending migrations
npm run db:seed        # load src/data/products.ts into the catalogue
npm run db:studio      # Drizzle Studio
npm run admin:create -- you@example.com "Your Name" --role owner
```

`scripts/migrate.mjs` is plain JavaScript using only runtime dependencies, so it also runs on the
production server where `drizzle-kit` is absent. The `db:sql`, `db:seed-sql` and `db:pending-sql`
scripts write to `exports/` for pasting into phpMyAdmin when the host gives no shell; `db:admin-sql`
prints its statement to stdout and the one-time password to stderr instead, deliberately writing
nothing to a file.

**Migrations apply on every deploy**, because `db:migrate` is the `prebuild` script and npm runs
that before `build`. A failed migration exits non-zero and so fails the build, and nothing is
published over a database that did not migrate. `build:turbo` has no such hook, so a local
Turbopack build does not migrate.

**A schema change and its migration are one change, and the migration lands first.** Adding a
column to `src/db/schema/` puts it in *every* SELECT against that table immediately —
`src/db/queries/catalogue.ts` selects the table object, which expands to all of its columns — so
code deployed ahead of its migration fails the build with `Unknown column`, as happened with a
`products.note` column in `e332eb0`. `prebuild` now prevents that on deploy; it does not help if
you add a column and query it locally against an unmigrated database. Anything **destructive**
still goes by hand: it would otherwise apply unattended with no export taken.

## Architecture

### The database is the source of truth; files are seeds and defaults

Two places look like data but are not:

- **`src/data/products.ts` is the seed, never the live catalogue.** Products, variants, inventory and
  images live in the database and are edited at `/admin/products`. Re-running `db:seed` rebuilds those
  rows from the file and discards admin edits — never against production.
- **`src/config/site.ts` holds defaults, not current values.** Rows in the `settings` table override
  them via `getSettings()` in `src/lib/settings.ts`, and a stored value is only used if it still
  type-checks against the default's shape. An empty table, or an unreachable database at build time,
  therefore still renders a working shop rather than a page of blanks.

`src/db/queries/catalogue.ts` is the only read path for the storefront, returning view models shaped for
components so the row→screen mapping happens once.

### MariaDB constraint: no Drizzle relational queries

Drizzle's `db.query.x.findMany({ with: ... })` emits `LEFT JOIN LATERAL`, which MariaDB does not
implement. Everything in `src/db/queries/` uses plain selects joined in JavaScript. New queries must do
the same.

### Money is paise, everywhere

Integer paise from the database through to `formatPrice()`. Field names carry the unit
(`pricePaise`, `shippingFlatPaise`). Rupees typed by a human are converted at the form boundary in the
admin actions. Indian retail prices **include** GST, so `src/lib/tax.ts` extracts tax from the marked
price rather than adding it on top, and intra- vs inter-state (CGST+SGST vs IGST) is decided once at
order placement and then stored — an invoice must keep saying the same thing forever.

### Admin auth: three checks, only two of which are real

1. `src/proxy.ts` runs on the edge runtime, cannot reach MySQL, and only notices whether a session
   cookie exists. A forged cookie passes it. It is a convenience and a redirect, not a control.
2. `src/app/admin/(dashboard)/layout.tsx` resolves the token against the database on every request.
3. **Every server action re-reads the session itself** via `getSessionUser()`, and re-checks the
   permission with `can()` from `src/lib/permissions.ts`. An action is a public endpoint and is not
   protected by the layout that rendered its form. Hidden controls are presentation; the decision is
   made server-side. Follow this in any new action.

Roles are `owner` and `staff` against one login screen; `src/lib/permissions.ts` lists per-role
permissions explicitly rather than granting `owner` everything, so a new permission is never silently
granted. Sessions store only a SHA-256 of the cookie, with both an absolute (7 day) and idle (8 hour)
limit. Two-factor lives in `src/lib/totp.ts` and `src/lib/two-factor.ts`.

### Caching and revalidation

Storefront pages declare `revalidate = 300` and `generateStaticParams()`, but **in production every
route renders on demand**. `src/app/layout.tsx` reads the CSP nonce with `await headers()`, and a
dynamic API in the root layout opts every route beneath it out of static rendering — a deployed build's
route table marks all of them `ƒ`, with only the file-based assets (`icon.png`, `manifest.webmanifest`,
`robots.txt`, `sitemap.xml`) static. The `revalidate` exports are therefore inert for HTML caching, and
a cold start pays for a full server render including database queries.

That is inherent to a per-request nonce, not a bug: nonce-based CSP and prerendered HTML are mutually
exclusive. Note the policy is Report-Only unless `CSP_ENFORCE=true`. Treat README.md's "every page is
pre-rendered as static HTML" as describing an intent that the nonce has since overtaken.

Per-customer and per-admin routes (`/admin/*`, `/cart`, `/checkout`, `/order/[number]`, API routes) are
additionally `force-dynamic`. Admin saves call `revalidatePath`, and external callers POST to
`/api/revalidate` with `REVALIDATE_SECRET`.

### Startup, environment and secrets

`src/instrumentation.ts` imports `src/lib/env.ts` on boot (Node runtime only), which validates the
environment and throws in production — a missing setting becomes a startup error the deployer sees, not a
500 a customer meets mid-checkout. It is hand-written with no dependencies and reports problems by
variable **name** only, never by value. In development it warns and continues.

Razorpay key secret and webhook secret are encrypted with AES-256-GCM (`src/lib/secret-box.ts`) under
`SECRETS_KEY`, which is deliberately in the environment and not the database. Environment variables win
over database rows, so production keeps live keys out of the database entirely. The admin shows only the
last four characters.

### Uploads

Uploads must land outside the application directory — Hostinger replaces that directory on every deploy,
so a photograph stored inside it disappears on the next push, silently and weeks after anyone would
connect the two. `src/lib/upload-dir.ts` owns that decision and carries no dependencies, because both
`src/lib/env.ts` (which runs at boot) and `src/lib/uploads.ts` (which pulls in sharp) need the same
answer and neither should import the other.

`UPLOAD_DIR` wins when set. Unset, the directory is **derived** from the deployment path: an ancestor
named `hbuilds`, or one sitting directly inside `domains`, identifies the per-domain root, and uploads go
to `uploads` beside it. Every candidate is checked with `isInside()` against the application directory and
discarded if it falls within — a derived path a deploy can reach fails at the one thing it exists to do.
On an unrecognised layout `deriveUploadDir()` returns null and `uploadDir()` **throws**: there is
deliberately no home-directory fallback, since `$HOME` is inside the image on a containerised host and
would reintroduce the silent loss with nothing left to warn anyone. `tests/upload-dir.test.mts` pins all
of this, including the invariant that no layout derives a path inside the application.

Every uploaded file is decoded and re-encoded through sharp rather than stored as it arrived, which
proves it is an image, strips EXIF, and defuses parser attacks; filenames are random. Files are served
back through `src/app/uploads/[...path]/route.ts`, which calls `resolveUploadPath()` *outside* its
try/catch — so a missing directory is a 500 rather than a 404, which is what makes the setting
externally observable.

### Bulk photograph import

`POST /api/import/photo` attaches imagery to an existing product over HTTP, so a catalogue can be
illustrated by script rather than one form submission at a time. Multipart: `file`, `handle`, optional
`alt`. Authorised by `IMPORT_SECRET` as a bearer token, compared with `secretMatches()` from
`src/lib/secret-compare.ts` — which `/api/revalidate` and `/api/maintenance` now share rather than
keeping a copy each.

**It is off unless `IMPORT_SECRET` is set, and is meant to be switched back off.** Unset, it answers 503;
set but under 24 characters, it also refuses. The variable is read per request, so clearing it closes the
door with no deploy. Boot warns while it is *set* rather than while it is missing, because an open door is
the thing nobody remembers. A bearer secret grants most of the admin's `product:images` permission to
whoever holds it, cannot be revoked per caller and never expires — hence the narrow blast radius: it can
only *add* imagery to products that already exist, and cannot create or delete a product, change a price,
or reorder or delete an existing photograph.

The write itself is `attachProductImages()` in `src/lib/product-images.ts`, shared with the admin action
in `products/image-actions.ts`. That sharing is the point: two implementations of "where does this
photograph sit" is two chances to disagree, and the symptom of disagreeing is duplicate `position` values
and an undefined shop-card image — a bug this shop has already had. Positions **append** at
`MAX(position)+1`, so an import never displaces the existing card image. Imports audit as
`images_imported` with a null actor, so they stay distinguishable from a person's upload.
`tests/product-images.test.mts` covers it against the real database, writing real files through sharp.

### Housekeeping

`src/lib/maintenance.ts` releases stock held by unpaid orders, deletes abandoned carts and purges expired
sessions. It runs **opportunistically** — on order placement and on opening the admin overview —
throttled to once per ten minutes by the `job_runs` table, because Hostinger stops the process when idle
so an in-process timer has nowhere to live. An hourly cron hits `/api/maintenance` with
`MAINTENANCE_SECRET` (falling back to `REVALIDATE_SECRET`) to cover quiet periods.

### CSP

The Content Security Policy carries a per-response nonce, so it is minted in `src/proxy.ts` rather than
declared in `next.config.mjs`; the nonce reaches server components through the `x-nonce` request header.
Static headers for assets that skip the proxy live in `next.config.mjs`. The policy ships as
`Content-Security-Policy-Report-Only` until `CSP_ENFORCE=true`.

## Conventions

- Server-side modules that must never reach the browser start with `import 'server-only'`.
- `@/*` maps to `src/*`. Strict TypeScript with `noUncheckedIndexedAccess`.
- Design tokens (the paper-toned palette, type scale, spacing) are defined at the top of
  `src/app/globals.css`; change a value there rather than hardcoding colours in components.
- `next.config.mjs` is JavaScript, not TypeScript, on purpose: a `.ts` config needs compiling before
  anything else can start, and Hostinger's build container fails at that step.
- Build tools (`tailwindcss`, `@tailwindcss/postcss`, `typescript`) sit in `dependencies`, not
  `devDependencies`, because hosts that run `npm install` with `NODE_ENV=production` skip dev
  dependencies and fail the build.
- Migrations in `drizzle/` are generated and committed; never hand-edit an applied one.
- `AGENTS.md` is regenerated by `next dev`. If it shows as modified, commit it with your work rather
  than reverting it.
