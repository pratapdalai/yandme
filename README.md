# You & Me — yandm.in

The You & Me storefront. Next.js (App Router) + TypeScript + Tailwind CSS, built to run on
Hostinger's Node.js hosting and deploy automatically from this GitHub repository.

Orders are taken on WhatsApp: every product page builds a `wa.me` link with the piece,
its style code, the chosen size and the price already written into the message.

---

## ⚠️ Do this before the site goes live

Sign in and open **/admin/settings**. The WhatsApp number shipped with the
site is a placeholder, and every "Order on WhatsApp" button goes nowhere until
it is replaced. The settings page says so in red until you fix it.

Everything on that page is stored in the database and takes effect within
seconds — no developer, no deploy. [`src/config/site.ts`](src/config/site.ts)
holds the **defaults**, which are used whenever the database has nothing to
say, so an empty table still produces a working shop rather than a page of
blanks.

### What is editable from /admin/settings

| | |
| --- | --- |
| Contact | WhatsApp number and how it is displayed, Instagram handle, email, studio location |
| Brand | Name, tagline, description, the rotating announcement lines |
| Promises | The four points shown beside the goods |
| Shipping | Free-shipping threshold and the flat rate below it |
| Tax | Registered state (decides CGST+SGST vs IGST) and GSTIN |
| Payments | Razorpay key id, key secret, webhook secret, test/live mode |

### How payment secrets are handled

Three values with three sensitivities:

- **Key id** is public — it is sent to the browser to open the checkout, so it
  is stored as-is and shown in full.
- **Key secret** can authorise refunds and read every payment.
- **Webhook secret** proves a webhook really came from Razorpay. Without it,
  anyone who finds the webhook URL could claim an order was paid.

The last two are **encrypted with AES-256-GCM before they are stored** and are
never sent to a browser — the admin shows only the last four characters. GCM is
authenticated, so a tampered row fails to open rather than decrypting to
something an attacker chose.

The encryption key is `SECRETS_KEY` in the environment, deliberately **not** in
the database — that separation is the entire point. Without it the app refuses
to store a payment secret rather than storing one readable.

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Environment variables win over the database, so production can keep live keys
in hPanel and out of the database entirely:
`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`.

--- | --- | --- |
| WhatsApp number | Admin → Settings, or `site.whatsapp.number` / `site.whatsapp.display` as the default | `917619396537` |
| Instagram handle | `site.instagram.handle` | `yandm.in` |
| Email address | Admin → Settings, or `site.email` as the default | `contact@yandm.in` |
| Studio location | `site.location` | `Bhubaneswar, Odisha, India` |

The number must be **country code first, digits only** — no `+`, no spaces, no dashes.
For an Indian mobile that means `91` followed by the ten digits, e.g. `919876543210`.

Also worth a look before launch:

- The product photography is placeholder art (see [Changing images](#changing-images)).
- The brand name is set to `You & Me` in `site.name`. Change it there if that is not final.
- The three policy pages in [`src/data/policies.ts`](src/data/policies.ts) are plain
  drafts. Edit them to match how you actually operate, and have someone check the
  privacy and terms pages before you take real orders.

---

## Running it on your own machine

You need **Node 20 or newer**.

```bash
npm install        # once
npm run dev        # http://localhost:3000
```

Other commands:

```bash
npm run build        # production build
npm start            # run the production build
npm run typecheck    # TypeScript, no build
npm run placeholders # regenerate any missing placeholder images
```

---

## Adding a product

Everything lives in [`src/data/products.ts`](src/data/products.ts). Add a product and
it appears automatically in the shop grid, the filters, the sitemap, the structured
data and — if you mark it `featured` — on the home page. Nothing else needs touching.

**1. Add the photographs** to `public/images/products/`. Name them after the slug you
are about to use, numbered from 1:

```
public/images/products/bianca-linen-dress-1.jpg
public/images/products/bianca-linen-dress-2.jpg
public/images/products/bianca-linen-dress-3.jpg
```

Shoot or crop them **3:4 portrait** (e.g. 1200 × 1600). Three images is the sweet spot:
the first is the card image, the second is what shows when someone hovers the card, and
the rest fill out the gallery. JPG or PNG both work — Next converts them to AVIF/WebP
and resizes them for each screen automatically.

**2. Copy a block** in the `products` array and edit it:

```ts
{
  slug: 'bianca-linen-dress',        // the URL: /product/bianca-linen-dress
  name: 'Bianca Linen Dress',
  sku: 'YM-DR-120',                  // your style code - goes into the WhatsApp message
  category: 'dresses',               // dresses | co-ords | kurta-sets | sarees | occasion
  price: 5490,                       // whole rupees, no symbol, no commas
  // compareAtPrice: 6900,           // optional - shows a struck-through was-price
  colour: 'Ecru',
  fabric: '100% washed linen',
  sizes: ['XS', 'S', 'M', 'L', 'XL'],
  summary: 'One line, shown under the title.',
  description: 'Two or three sentences. Also used for the meta description.',
  details: ['Concealed back zip', 'Unlined', 'Mid-calf length'],
  care: ['Machine wash cold', 'Line dry in shade'],
  modelNote: 'Model is 5’8” and wears a size S.',   // optional
  images: [
    { src: '/images/products/bianca-linen-dress-1.jpg', alt: 'Describe the garment' },
    { src: '/images/products/bianca-linen-dress-2.jpg', alt: 'Describe the garment' },
    { src: '/images/products/bianca-linen-dress-3.jpg', alt: 'Describe the garment' },
  ],
  badge: 'New',                      // optional: New | Bestseller | Limited | Last few
  featured: true,                    // optional: show it on the home page
  inStock: true,                     // false turns the card into "Sold out"
  madeToOrder: true,                 // optional: shows the made-to-order note
},
```

**3. Save, commit and push.** The live site rebuilds from the new file.

### Rules worth remembering

- `slug` must be unique, lowercase, hyphenated, no spaces — it is the URL.
- `price` is a plain number. `5490` renders as `₹5,490`.
- Write a real `alt` for every image. It is what a blind customer hears and what Google
  reads, and it is the difference between ranking and not.
- To take something off sale, set `inStock: false` rather than deleting it — the page
  keeps working and offers a "tell me when it's back" WhatsApp link.
- To remove a piece permanently, delete its block and its image files.

### Adding a whole category

Add an entry to the `categories` array in the same file, then drop an image at
`public/images/collections/<id>.png`. It appears in the home page rail, the filters,
the mobile menu and at `/collections/<id>`.

---

## Changing images

All imagery sits under `public/images/`. Replace a file with your own, keep the same
path, and the site picks it up — no code change needed.

| Folder | Used for | Suggested size |
| --- | --- | --- |
| `products/` | Product photography | 1200 × 1600 (3:4) |
| `collections/` | Category tiles on the home page | 1400 × 1750 (4:5) |
| `hero/` | The home page hero | 2400 × 1500, wide |
| `lookbook/` | The lookbook plates | see `src/data/lookbook.ts` |
| `instagram/` | The Instagram grid | 900 × 900 (square) |
| `editorial/` | About, story and contact imagery | as listed in the code |
| `og/og-default.png` | The preview card when the site is shared | 1200 × 630 exactly |

The site icon is `src/app/icon.png` (512 × 512) and `src/app/apple-icon.png` (180 × 180).
Replace those two files to change the browser tab and home-screen icon.

### About the placeholders

Every image currently in the repo is a generated placeholder — a tonal plate with the
wordmark and the word "PLACEHOLDER" on it, so nothing accidentally ships looking real.
They are produced by `scripts/generate-placeholders.mjs`.

```bash
npm run placeholders            # fill in anything missing; never overwrites
node scripts/generate-placeholders.mjs --force   # regenerate everything
```

It skips any file that already exists, so once you drop a real photograph at a path it
is safe to run again — your photograph stays.

### Lookbook

The editorial gallery is driven by [`src/data/lookbook.ts`](src/data/lookbook.ts). Each
plate has a `span` (`full`, `wide`, `half`, `third`) which decides how much of the grid
it takes on desktop — that is what gives the page its rhythm. Set `width` and `height`
to the real pixel size of your file so the page never jumps while loading, and set
`productSlug` to link a plate to the piece it shows.

---

## Editing the words

| Page | File |
| --- | --- |
| Home | `src/app/page.tsx` plus the sections in `src/components/home/` |
| Shop | `src/app/shop/page.tsx` |
| About | `src/app/about/page.tsx` |
| Contact + FAQ | `src/app/contact/page.tsx` |
| Size guide | `src/app/size-guide/page.tsx` |
| Shipping, privacy, terms | `src/data/policies.ts` |
| Announcement bar, nav, footer links | `src/config/site.ts` |

---

## The contact form

The form at `/contact` and the newsletter box in the footer both post to
`src/app/api/contact/route.ts`, which **writes to the database** — the `enquiries` and
`newsletter_subscribers` tables.

Read them in phpMyAdmin (hPanel → Databases), or:

```sql
SELECT created_at, name, email, phone, topic, message
FROM enquiries WHERE status = 'new' ORDER BY created_at DESC;
```

Re-subscribing an address that had opted out updates the existing row rather than
creating a second one, and records the new consent timestamp.

To *also* get an email when something arrives, set one environment variable:

```
CONTACT_WEBHOOK_URL=https://formspree.io/f/xxxxxxxx
```

Any endpoint that accepts a JSON POST works — Formspree, Make, Zapier, n8n. The
database stays the source of truth; the webhook is only a notification.

If the database is unreachable **and** no webhook is configured, the route answers
with a 502 and tells the customer to use WhatsApp instead, rather than claiming a
message was received that nobody will ever read. The full submission is written to the
server log in that case, so it can still be recovered.

The route validates input, rejects bots with a honeypot field, normalises email
addresses to lowercase, and rate-limits to six submissions per IP per ten minutes.

---

## The database

MariaDB/MySQL, accessed with [Drizzle](https://orm.drizzle.team). The schema lives in
`src/db/schema/` and the full design — including the phases still to be built — is in
[docs/DATA-MODEL.md](docs/DATA-MODEL.md).

```bash
npm run db:generate   # turn schema changes into a .sql file in /drizzle
npm run db:migrate    # apply pending migrations
npm run db:seed       # load src/data/products.ts into the catalogue (once)
npm run db:studio     # browse the data in a local UI
npm run shopify:csv   # export the catalogue as a Shopify import file
```

> **The build now needs a database.** `generateStaticParams` enumerates the
> product, collection and policy routes from the catalogue, so `npm run build`
> fails without a reachable `DATABASE_URL` — it stops at "Collecting page data".
> Set it in hPanel's environment variables before deploying.

### Where products live now

`src/data/products.ts` is **the seed, not the source**. The live catalogue is in
the `products`, `product_variants` and `inventory_levels` tables. Re-running
`db:seed` rebuilds those rows from the file and discards edits made elsewhere,
so do not run it against production once you start editing there.

Pages are rendered on demand, so an edit is visible on the very next request —
there is no cache to wait out. The `revalidate = 300` exports on the storefront
pages are inert for now; see **Why every page renders on demand** below.
`/api/revalidate` is kept for the day that changes, and still clears any route
cache entries:

```bash
curl -X POST https://yandm.in/api/revalidate   -H 'Content-Type: application/json'   -d '{"secret":"...","paths":["/product/fiorella-wrap-dress"]}'
```

### A MariaDB constraint worth knowing

Drizzle's relational query API (`db.query.x.findMany({ with: ... })`) generates
`LEFT JOIN LATERAL`, which MySQL 8 supports and **MariaDB does not implement**.
Hostinger runs MariaDB, so the queries in `src/db/queries/` deliberately use
plain selects joined in JavaScript instead. If you add queries, do the same.

`db:migrate` is deliberately plain JavaScript using only runtime dependencies, so it
also runs on the production server where `drizzle-kit` is not installed.

### Migrations run themselves on deploy

`db:migrate` is wired in as the **`prebuild`** script, which npm runs before `build`
without being asked. So every deploy migrates the database and then builds, and
Hostinger's build command stays plain `npm run build`.

The order is the point. A column added to `src/db/schema/` appears in **every** SELECT
against that table at once — `src/db/queries/catalogue.ts` selects the table object,
which expands to all of its columns — so pushing a schema change whose migration has
not been applied fails the build with `Unknown column`. That has happened. Migrating
first makes it impossible rather than merely unlikely.

A failed migration exits non-zero, which fails the build, which means nothing is
published over a database that did not migrate. Re-running is free: drizzle records
what it has applied in `__drizzle_migrations`.

> **What this does not protect you from.** A migration that **removes or rewrites**
> data — a `DROP COLUMN`, a narrowed type — now applies on its own, with no export
> taken and nobody looking at it. If the build then fails, the database is ahead of
> the code still serving the site. Additive migrations are safe in either order;
> anything destructive should be kept out of `/drizzle` until you have taken an
> export from hPanel, applied it by hand, and watched it work.

**Local development** uses a MariaDB on `127.0.0.1:3306`. **Production** uses the
database you create in hPanel → Databases → MySQL; put its connection string in
hPanel → Environment variables as `DATABASE_URL`, and add `DATABASE_SSL=true` if the
connection is made over the network.

> **Take an export before deploying a migration.** Deploying is what applies it
> now, so the moment to back up is before the push, not before a command you run
> by hand. hPanel → Databases → phpMyAdmin → Export.

---

## The admin area

Sign in at **`/admin/login`**. It is `noindex` and gated on every request.

Create the first account:

```bash
npm run admin:create -- you@example.com "Your Name" --role owner
```

It prints a generated password **once** — put it straight into a password
manager. Run the same command again for an existing address to reset that
password, which also signs that account out everywhere.

After that you never need the command line again: **/admin/team** lets an
owner add staff, reset passwords and remove access.

### One sign-in, two views

There is a single login for everyone. Two screens against the same credential
store would not add security — an attacker posts to whichever endpoint they
like — but it would double the login code and leave staff wondering which
door is theirs. What differs is what you see after signing in.

| | Staff | Owner |
| --- | --- | --- |
| Order status, notes, dispatch | Yes | Yes |
| Stock counts | Yes | Yes |
| Photographs and labels | Yes | Yes |
| Enquiries | Yes | Yes |
| **Prices** | No | Yes |
| **Publish, archive, feature** | No | Yes |
| **Cancel an order** | No | Yes |
| **Stock valuation** | No | Yes |
| **Manage the team** | No | Yes |

Controls staff cannot use are hidden, but **hiding is not the check**. Every
server action re-reads the role and decides for itself, because a browser can
post anything it likes. A staff member who forges the form still cannot change
a price.

What is in there:

| Page | What it does |
| --- | --- |
| `/admin` | Counts, stock value, and every size running low |
| `/admin/products` | All pieces with price, sizes, stock and status |
| `/admin/products/<handle>` | Edit title, summary, status, badge, featured, the price and stock of each size, and upload photographs |
| `/admin/enquiries` | Contact form inbox, markable new/replied/closed, plus the mailing list |

Saving a product shows up on the live shop immediately: pages are rendered on
demand, so the next request reads the row you just wrote.

### Uploading photographs

On any product's edit page. Several files at once, each with a **label** — the
label is the alt text, which is what a blind customer hears and what Google
reads, so a real description beats the product name. Existing images can be
relabelled, reordered or removed.

Every file is **decoded and re-encoded** rather than stored as it arrived.
That proves it is genuinely an image, drops EXIF — which carries camera serial
numbers and GPS coordinates — and means a file crafted to attack an image
parser never reaches a visitor. Anything over 2000px on its longest edge is
resized, and filenames are random rather than taken from the upload.

> **`UPLOAD_DIR` needs no setting on Hostinger.** Left unset, the app reads
> the deployment path and stores photographs at `~/domains/<domain>/uploads`,
> outside the directory a deploy replaces. The startup log names the directory
> it chose — **include it in your backups**, because nothing else does.
>
> Set it explicitly to store them elsewhere, or when the host is not one the
> default recognises: it keys off a `hbuilds` or `domains` directory, so a
> container or a bare VPS has nothing to go on. There the app **refuses** to
> upload rather than write somewhere a deploy would silently wipe — losing
> product photographs weeks after they were taken is a worse failure than
> refusing one today. Example: `/home/u123456/domains/yandm.in/uploads`

#### Illustrating a whole catalogue at once

Eighteen pieces at five photographs each is ninety trips through that form. So
there is a second way in, meant for exactly that job and nothing else:

```bash
curl -X POST https://yandm.in/api/import/photo   -H "Authorization: Bearer $IMPORT_SECRET"   -F "handle=lucia-slip-dress"   -F "alt=A black silk slip dress, photographed from the front"   -F "file=@/path/to/photo.jpg"
```

It does exactly what the form does — same resize, same re-encode, same EXIF
stripping, same append-to-the-end position — and answers with the stored path
and the position it took.

> **Turn it off when you are done.** Without `IMPORT_SECRET` the endpoint
> answers 503 and does nothing, which is how it should normally sit. While the
> variable is set, anyone holding that string can add photographs to your
> products; a bearer secret cannot be revoked for one caller, never expires,
> and leaves the same audit entry whoever sends it. Set it, run the import,
> **clear it**. The variable is read on every request, so clearing it closes
> the door immediately with no deploy. The startup log reminds you every time
> it boots while the variable is still there.
>
> It is deliberately narrow: it can only *add* imagery to a product that
> already exists. It cannot create or delete a product, change a price, or
> reorder or delete a photograph. The worst a stolen secret achieves is
> unwanted pictures, which you can see at once and remove in the admin.
>
> Needs at least 24 characters or it refuses to open. Generate one with
> `node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"`.

---

### How it is secured

- **Passwords**: scrypt from Node's standard library, 32 MiB per hash, with the
  parameters stored inside the hash so they can be raised later without
  invalidating anyone's password. (`docs/DATA-MODEL.md` says argon2id; every
  argon2 package for Node is a native module, and a native build failing on
  shared hosting means a failed deploy. scrypt is on OWASP's acceptable list
  and ships with Node.)
- **Sessions** live in the database. Only a SHA-256 of the cookie is stored, so
  reading the table does not let anyone mint a working cookie.
- **Two gates.** `src/proxy.ts` runs on the edge and can only check that a
  cookie exists — a forged one passes it. The real check resolves the token
  against the database on every request, in the dashboard layout. Every server
  action re-checks the session too, because an action is a public endpoint and
  is not protected by the layout that rendered its form.
- **Lockout** after 8 failed attempts, for 15 minutes. Failures always return
  the same message, so the form never reveals whether an address exists.
- **Audit log**: logins, failed logins and product edits are recorded with who
  and when.

---

## Housekeeping

Placing an order holds stock. Something has to let go of that hold when the
order is never paid for, or the shop slowly loses the ability to sell those
sizes.

`src/lib/maintenance.ts` does three things:

- **Releases stock from unpaid orders** older than `unpaidOrderHoldHours`
  (48 by default, in `src/config/site.ts`). The order is marked `expired` and
  kept — the record of what someone tried to buy is worth having, and a
  customer who turns up later with the money should still find it. A **paid**
  order keeps its stock however long dispatch takes.
- **Deletes abandoned baskets** after `abandonedCartDays`.
- **Clears expired admin sessions.**

It runs **opportunistically** — when an order is placed, and when the admin
overview is opened — throttled to once every ten minutes by the `job_runs`
table. There is no timer inside the app because Hostinger stops the process
when it is idle, so a timer has nowhere to live.

On a quiet shop nothing triggers it, so point an hourly cron at the endpoint.
**hPanel → Advanced → Cron Jobs:**

```bash
curl -fsS -X POST https://yandm.in/api/maintenance   -H "x-maintenance-secret: YOUR_SECRET"
```

Set `MAINTENANCE_SECRET`, or leave it unset and it reuses `REVALIDATE_SECRET`.
Without either, the endpoint refuses every request — an open endpoint that
writes to the database is not something to leave lying around.

---

## Deploying to Hostinger

The Unlimited Web Hosting plan on `yandm.in` supports Node.js web apps, and Hostinger
lists Next.js as a supported framework — so this deploys as a real server, with the
contact API and on-the-fly image optimisation intact. No VPS needed.

### One-time setup

**hPanel → Websites → Add Website → Node.js web app**, then connect this GitHub
repository.

> If `yandm.in` is already attached to your plan as a regular website, Hostinger asks
> you to remove that website first before deploying the Node.js app under the same
> domain.

Deploy settings:

| Field | Value |
| --- | --- |
| Framework preset | **Next.js** (auto-detected from `package.json`) |
| Branch | `main` |
| Node.js version | **22** |
| Build command | `npm run build` |

> `npm run build` runs `next build --webpack`. Next 16 builds with Turbopack by
> default, which needs more memory than a shared build container tends to have —
> Hostinger's builder refuses it. Webpack takes roughly three times as long but
> produces the same output. `npm run build:turbo` is still there for local use.
| Package manager | npm (auto-detected from `package-lock.json`) |
| Output directory | `.next` |
| Entry file | leave blank — ignored for Next.js |

You do not set an install command or a start command. Hostinger runs `npm install`
itself, then your build command, then starts the Next.js server for you.

**Environment variables** (hPanel → Environment variables — they persist across
deploys). Set these **before the first build**: the product and collection routes
are enumerated from the catalogue at build time, so the build fails without a
database.

```
NEXT_PUBLIC_SITE_URL=https://yandm.in
DATABASE_URL=mysql://user:password@localhost:3306/dbname
REVALIDATE_SECRET=<long random string>
SECRETS_KEY=<32 random bytes, base64 — see "How payment secrets are handled">
CONTACT_WEBHOOK_URL=        # optional, see "The contact form" above
UPLOAD_DIR=                 # optional on Hostinger, see "Uploads" above
```

The database can also be given as the separate `DB_HOST`, `DB_PORT`, `DB_NAME`,
`DB_USER` and `DB_PASSWORD` variables, which is the form Hostinger's database
screen and its own setup guide hand you. `DATABASE_URL` wins when both are set.

> `localhost` is correct here — the app runs on the same machine as the
> database. It also means the database is **not** reachable from your own
> computer, which is why the schema goes in through phpMyAdmin below.

### Do not upload files by hand

Hostinger's File Manager shows a `DO_NOT_UPLOAD_HERE` marker beside
`public_html` for a reason: a Node.js app does not live there, and uploading a
copy by hand throws away automatic deploys. Connect this repository instead —
then every push to `main` rebuilds the site.

### Getting the schema into the production database

**The first deploy does this for you.** Migrations run as `prebuild`, so pushing
to an empty database creates all 27 tables before the build touches them. You do
not have to do anything here.

What you still do by hand is the **catalogue and your login** — skip to the block
below. The rest of this section is the fallback for when the build container
cannot reach the database and the deploy fails before it builds.

<details>
<summary>Loading the schema by hand (fallback)</summary>

```bash
npm run db:sql        # writes exports/schema.sql
```

Open hPanel → Databases → phpMyAdmin, select your database, and run that file
**once**, on an empty database. It creates all 27 tables and records the
migrations as applied, so a later `npm run db:migrate` — or the next deploy —
continues from there instead of trying to create everything again.

</details>

Then load the catalogue and create your login, also through phpMyAdmin:

```bash
npm run db:seed-sql                                   # exports/seed.sql
npm run db:admin-sql -- you@example.com "Your Name"   # prints two statements
```

Run `seed.sql` after `schema.sql`. It uses `REPLACE`, so running it twice
cannot duplicate anything. The admin command prints a password **once** and
puts only the hash in the SQL.

**Paste both statements `db:admin-sql` prints.** The first creates or updates
the account; the second deletes that account's sessions, which is what signs it
out everywhere. Skip it on a reset and the old password stops working while
anyone already holding a session cookie keeps their access for up to another
seven days — so a reset meant to lock someone out would not.

`db:admin-sql` makes an **owner** unless told otherwise, because the first
account has nobody to grant it anything. Everyone after that should be staff
unless they genuinely need prices, order cancellation and customer erasure:

```bash
npm run db:admin-sql -- them@example.com "Their Name" --role staff
```

Run it on an address that already exists and it resets that password, signs that
account out everywhere and leaves the role alone — so recovering a locked-out
colleague cannot promote them, and cannot demote your last owner. Only an
explicit `--role` changes a role, and an unrecognised value stops the script
rather than picking one.
Once one owner can sign in, **/admin/team** is the better tool: it shows the
password on screen and writes an audit entry.

**Via a shell**, if you have one, all of that is simpler:

```bash
npm run db:migrate
npm run db:seed
npm run admin:create -- you@example.com "Your Name" --role owner
```

> Note that Hostinger's database host is `localhost` *from the application's
> point of view*, so it is not reachable from your own machine. Pointing
> `db:seed` at production from your laptop needs remote MySQL enabled for your
> IP first — which is why the SQL route above exists.

### After that

Push to `main` and Hostinger rebuilds automatically — GitHub notifies it by webhook, it
pulls the commit, installs, builds and restarts. One deploy runs at a time; extra pushes
queue. You can also hit **Redeploy** in the site dashboard.

### Things worth knowing

- **Cold starts.** Hostinger stops an app's process after a quiet period and starts it
  again on the next request, so the first hit after an idle spell is slower — it has to
  boot Node *and* server-render the page, database queries included. `generateStaticParams`
  still runs at build time, which is why the build needs a database, but the HTML itself
  is not prerendered.
- **Why every page renders on demand.** `src/app/layout.tsx` reads the CSP nonce with
  `await headers()`. A dynamic API in the **root** layout opts every route beneath it out
  of static rendering, so a deployed build's route table marks them all `ƒ`, and only the
  file-based assets (`icon.png`, `apple-icon.png`, `manifest.webmanifest`, `robots.txt`,
  `sitemap.xml`) come out static. The `revalidate = 300` exports on the storefront pages
  are therefore inert for HTML caching. This is inherent, not accidental: a per-request
  nonce cannot live inside prerendered HTML — you get one or the other. Worth revisiting
  only if the nonce is traded for a hash-based policy. Note that `src/proxy.ts` sends the
  policy as Report-Only unless `CSP_ENFORCE=true`, so until that is set the cost is being
  paid for a policy that only reports.
- **Build limits.** Install and build each get 15 minutes — this project builds in well
  under one.
- **If the deploy fails with a missing standalone build**, add
  `NEXT_OUTPUT_STANDALONE=true` to the environment variables. It switches
  [`next.config.ts`](next.config.ts) to Next's standalone output. It is off by default
  because `npm start` refuses to run against a standalone build, which would break local
  testing.
- **[`server.js`](server.js) is not used by Hostinger's Next.js flow** — it ignores the
  entry file and starts Next itself. It is kept for any other host that wants a plain
  `.js` entry point, and it honours `PORT`.

> **Why the build tools are in `dependencies` and not `devDependencies`:** many hosts run
> `npm install` with `NODE_ENV=production`, which skips `devDependencies` entirely and
> makes the build fail with a missing-Tailwind error. Keeping `tailwindcss`,
> `@tailwindcss/postcss` and `typescript` in `dependencies` removes that whole class of
> deploy failure. It costs nothing at runtime.

> **Why the build tools are in `dependencies` and not `devDependencies`:** many hosts run
> `npm install` with `NODE_ENV=production`, which skips `devDependencies` entirely and
> makes the build fail with a missing-Tailwind error. Keeping `tailwindcss`,
> `@tailwindcss/postcss` and `typescript` in `dependencies` removes that whole class of
> deploy failure. It costs nothing at runtime.

### Pointing the domain

In hPanel, point `yandm.in` (and `www.yandm.in`) at the Node.js app and enable the
free SSL certificate. `NEXT_PUBLIC_SITE_URL` must match the final domain exactly,
including `https://` and no trailing slash — canonical URLs, the sitemap and the
social preview cards are all built from it.

---

## What is already handled

- **SEO** — per-page titles and descriptions, canonical URLs, Open Graph and Twitter
  cards, `sitemap.xml` and `robots.txt` generated from the product data, and
  JSON-LD structured data (`ClothingStore`, `Product` with price and availability,
  `BreadcrumbList`, `FAQPage`) so products can appear as rich results.
- **Performance** — images are converted to AVIF/WebP and resized per screen, and both
  typefaces are self-hosted and preloaded so there is no third-party request and no
  build-time font download. Pages are server-rendered on demand rather than prerendered,
  for the reason under **Why every page renders on demand**.
- **Accessibility** — a skip link, visible focus rings, labelled form fields with live
  error messages, keyboard-operable gallery, filters and lightbox, colour contrast at
  WCAG AA, and `prefers-reduced-motion` honoured throughout.
- **Mobile first** — a sticky WhatsApp order bar on product pages, a filter drawer, swipe
  galleries, and tap targets at 44 px.

---

## Project layout

```
docs/
  DATA-MODEL.md       the full database design, phase by phase
drizzle/              generated migration SQL - commit these
public/
  fonts/              self-hosted Cormorant Garamond + Jost
  images/             all site imagery
scripts/
  generate-placeholders.mjs
  migrate.mjs         applies pending migrations
src/
  db/
    client.ts         pooled connection
    schema/           table definitions
  app/                pages and routes (App Router)
    api/contact/      the contact + newsletter endpoint
    collections/      /collections/<category>
    policies/         /policies/<slug>
    product/          /product/<slug>
    globals.css       design tokens and shared styles
    layout.tsx        shell, metadata, structured data
  components/         UI, grouped by the part of the site it serves
  config/site.ts      ← brand details, nav, contact
  data/
    products.ts       ← the catalogue
    lookbook.ts       ← the editorial gallery
    policies.ts       ← shipping, privacy, terms
  lib/                formatting, WhatsApp links, structured data
server.js             startup file for Hostinger
```

## Design notes

Cormorant Garamond for headings, Jost for body copy. A warm paper-toned neutral palette
(`porcelain`, `bone`, `sand`, `stone`, `graphite`, `ink`) with a single sienna accent.
All of it is defined as tokens at the top of
[`src/app/globals.css`](src/app/globals.css) — change a value there and it updates
everywhere.
