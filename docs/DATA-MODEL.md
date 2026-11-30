# Data model & storage plan

How Y & ME moves from a catalogue that hands off to WhatsApp, to a shop that
remembers products, customers, orders, payments and status.

Status: **proposal, nothing built yet.** Read the decision in §1 first — it changes
everything downstream.

---

## 1. The decision that drives everything

Today an order is a WhatsApp message. There is no record of it anywhere except that
chat. Two very different things could fix that, and they cost very different amounts:

### Option A — Keep WhatsApp ordering, add a back office

Customers still order on WhatsApp. You get an admin area where you record the order
once, and from then on the system owns it: order number, items, amounts, status,
tracking, history. Customers check `/order/YM-2026-0041` with their phone number to
see where it is.

- **No payment gateway, no KYC, no card data, no accounts to secure.**
- You keep the conversational selling that actually works for a small label.
- The data model below is built in full; you just don't switch on checkout.
- Realistically **1–2 weeks** of work.

### Option B — A real online store

Cart, checkout, payment gateway, customer accounts, saved addresses, order history,
automatic status emails.

- Needs a **registered business, a payment gateway account and KYC** (Razorpay or
  Cashfree for India). That is paperwork and a settlement bank account, not code.
- Needs someone watching it daily — failed payments, refunds, disputes.
- Brings the DPDP Act 2023 into scope properly: consent, purpose limits, deletion
  requests, breach notification.
- Realistically **4–6 weeks**, plus ongoing operational load.

**My recommendation: build the schema for B, switch on A first.** The tables below
are designed so that turning on checkout later is additive — you add `payments` rows
and a checkout flow, you don't migrate anything. Going straight to B before you have
order volume is how small labels end up maintaining a shop instead of running one.

---

## 2. What your hosting allows

| | |
| --- | --- |
| Database | **MariaDB / MySQL** only — it is what the Unlimited plan provides |
| Not available | PostgreSQL, MongoDB, Redis (those need a VPS or an external service) |
| Access | phpMyAdmin in hPanel, plus MySQL over the network from the Node app |
| App process | **Stops when idle, restarts on the next request** |
| Build | 15 minutes max for install + build |

Three consequences worth designing around:

1. **The app process dies and comes back.** Keep the connection pool small (2–5) and
   let it reconnect. Don't hold state in memory — the in-memory rate limiter in
   `src/app/api/contact/route.ts` already resets on restart, which is fine for a form
   and not fine for anything that matters.
2. **No Redis.** Sessions go in the database or in signed cookies. Any job queue has
   to be a database table polled on request, or an external cron.
3. **Uploaded images must not live in the deploy folder.** Hostinger builds into
   `~/domains/yandm.in/hbuilds/current/nodejs` and swaps the symlink on each deploy —
   anything written inside it is gone on the next push. Product photographs that
   someone uploads through an admin panel need either a path outside the build
   (e.g. `~/domains/yandm.in/public_html/uploads`) or object storage.

---

## 3. Rules I would not bend

These are the things that are painful to retrofit and cheap to get right now.

**Money is an integer count of paise.** `price_paise INT`, never `DECIMAL`, never
`FLOAT`. `₹5,890` is `589000`. Floating point loses money, quietly, in ways that only
show up in a reconciliation months later.

**Never store payment instruments.** No card number, no CVV, no UPI PIN — not
encrypted, not hashed, not "temporarily". You store the gateway's identifiers
(`razorpay_payment_id`, status, amount) and nothing else. The gateway holds the
instrument; that is what you are paying it for. Storing card data drags you into
PCI-DSS, which is not a thing a two-person label should be inside.

**Snapshot everything onto the order.** An order line stores the product's name,
SKU, size and unit price *as they were at the time of sale* — not just a foreign key.
Prices change, products get renamed, items get archived. An invoice from March must
still render correctly in December.

**Status is an append-only log, not a column you overwrite.** `orders.status` holds
the current value for fast queries, and `order_status_events` records every
transition with who and when. When a customer asks "when did you dispatch it", you
want an answer, not an inference.

**Consent is a stored fact with a timestamp.** Marketing consent, when it was given,
and how. Under the DPDP Act you may have to prove it.

**Timestamps in UTC, displayed in IST.** `DATETIME` columns in UTC, formatted at the
edge. Mixing zones in the database is a bug factory.

Everything is `utf8mb4` / `utf8mb4_unicode_ci` — you need it for `₹` and for names.

---

## 4. The schema

### Catalogue

```
categories
  id, slug (unique), label, title, blurb, image_path, sort_order

products
  id, slug (unique), sku (unique), name, category_id -> categories.id,
  summary, description, fabric, colour,
  price_paise INT, compare_at_paise INT NULL,
  status ENUM('draft','active','archived') DEFAULT 'draft',
  made_to_order BOOL, lead_time_days INT NULL,
  details JSON, care JSON, model_note,
  badge ENUM('new','bestseller','limited','last_few') NULL,
  featured BOOL, position INT,
  created_at, updated_at
  INDEX (status, category_id), INDEX (featured)

product_variants              -- a size is a variant, and stock lives here
  id, product_id -> products.id,
  size, sku (unique),
  stock_qty INT DEFAULT 0,
  price_override_paise INT NULL,
  is_active BOOL
  UNIQUE (product_id, size)

product_images
  id, product_id -> products.id, variant_id NULL,
  path, alt, position, width, height
  INDEX (product_id, position)
```

Sizes have to be rows, not a JSON array, the moment you want stock counts. "Size M of
the Fiorella is sold out but S and L are not" is unanswerable otherwise.

### Customers

```
customers
  id, phone_e164 (unique)         -- '+919876543210', the WhatsApp-native identity
  email (unique, nullable), name,
  marketing_consent BOOL DEFAULT 0, consent_at NULL, consent_source,
  notes,                          -- your own notes: "prefers longer hems"
  created_at, updated_at, deleted_at NULL

customer_addresses
  id, customer_id -> customers.id,
  label, line1, line2, city, state, pincode, country DEFAULT 'IN',
  is_default BOOL
  INDEX (customer_id)

customer_preferences            -- the soft stuff, one row per customer
  customer_id -> customers.id (PK),
  preferred_sizes JSON,         -- ['S','M']
  preferred_categories JSON,
  measurements JSON,            -- bust/waist/hip, for made-to-order
  updated_at

wishlist_items
  id, customer_id, product_id, created_at
  UNIQUE (customer_id, product_id)
```

Phone is the primary identity, not email — your customers arrive from WhatsApp and
Instagram. Store it in E.164 (`+91…`) so it is unambiguous and matches the gateway's
format.

`deleted_at` rather than a hard delete, so a deletion request can be honoured without
destroying the order history you are legally required to keep for tax.

### Orders

```
orders
  id, order_number (unique)       -- 'YM-2026-0041', human-safe, never the raw id
  customer_id -> customers.id,
  channel ENUM('whatsapp','web','instagram','manual'),
  status ENUM('draft','pending_confirmation','confirmed','in_production',
              'packed','dispatched','delivered','cancelled','returned','refunded'),
  subtotal_paise, shipping_paise, discount_paise, total_paise,
  currency CHAR(3) DEFAULT 'INR',
  shipping_address JSON,          -- snapshot, not a foreign key
  customer_note, internal_note,
  placed_at, updated_at
  INDEX (status, placed_at), INDEX (customer_id)

order_items
  id, order_id -> orders.id,
  product_id NULL, variant_id NULL,        -- nullable: the product may be archived
  name_snapshot, sku_snapshot, size_snapshot,
  unit_price_paise, qty, line_total_paise
  INDEX (order_id)

order_status_events
  id, order_id -> orders.id,
  from_status, to_status, note,
  created_by,                     -- admin user, or 'system'
  created_at
  INDEX (order_id, created_at)

shipments
  id, order_id -> orders.id,
  courier, tracking_number, tracking_url,
  dispatched_at, delivered_at
```

### Payments

```
payments
  id, order_id -> orders.id,
  gateway ENUM('razorpay','cashfree','manual_upi','bank_transfer','cod'),
  gateway_order_id, gateway_payment_id,      -- their references, nothing of ours
  method ENUM('upi','card','netbanking','wallet','cod','other') NULL,
  amount_paise,
  status ENUM('created','authorized','captured','failed','refunded','partly_refunded'),
  failure_reason NULL,
  gateway_payload JSON,           -- the webhook body, for disputes
  created_at, updated_at
  INDEX (order_id), UNIQUE (gateway, gateway_payment_id)

refunds
  id, payment_id -> payments.id,
  gateway_refund_id, amount_paise, reason,
  status ENUM('pending','processed','failed'),
  created_at
```

`manual_upi` matters for Option A: most of your orders will be paid by a UPI transfer
you confirm by eye. That is still a payment and still belongs in this table — with the
UTR reference, not anyone's UPI ID.

An order has *many* payments: a failed attempt then a successful one, or a deposit
then a balance on a made-to-order piece. One-to-one will bite you.

### Everything else

```
enquiries                       -- the contact form, which currently goes to a log file
  id, name, email, phone, topic, message,
  source, status ENUM('new','replied','closed'),
  created_at, handled_at, handled_by

newsletter_subscribers
  id, email (unique), confirmed_at NULL, unsubscribed_at NULL,
  token, created_at

admin_users
  id, email (unique), password_hash, role ENUM('owner','staff'),
  last_login_at, created_at

sessions                        -- if not using signed-cookie sessions
  id, user_id, expires_at
```

Password hashing is **argon2id** or bcrypt. Two admin accounts, one each. Nothing
clever.

---

## 5. Build order

**Phase 1 — Stop losing data.** `enquiries` and `newsletter_subscribers` tables, and
point the existing `/api/contact` route at them instead of `console.info`. Small,
self-contained, immediately useful, and it proves the database connection works in
production before anything important depends on it.

**Phase 2 — The back office.** `customers`, `orders`, `order_items`,
`order_status_events`, `payments` (manual only), `shipments`. An admin area at
`/admin` behind a login where you type in an order from a WhatsApp chat and move it
through its statuses. A public `/order/[number]` lookup by order number + phone.
*This is where Option A ends, and it is a real improvement.*

**Phase 3 — Catalogue into the database.** `categories`, `products`,
`product_variants`, `product_images`, plus product editing in the admin area and image
upload to storage outside the build directory. Product pages switch from
build-time static to ISR with on-demand revalidation when you save an edit.
Stock counts become real, and sold-out sizes become accurate.

**Phase 4 — Checkout.** Cart, Razorpay or Cashfree, webhook handler, real `payments`
rows, order confirmation. Customer accounts via phone OTP, `customer_addresses`,
`customer_preferences`, `wishlist_items`, order history.

Each phase ships on its own and leaves the site working.

---

## 6. Stack

| | Choice | Why |
| --- | --- | --- |
| Driver | `mysql2` | The standard, works with MariaDB |
| ORM | **Drizzle** | Pure TypeScript, no binary engine. Prisma's query engine is heavy for a shared host with a 15-minute build limit and a process that idle-stops |
| Migrations | `drizzle-kit` | Generates plain SQL you can also paste into phpMyAdmin |
| Admin auth | Auth.js v5, credentials provider | Two users; don't build your own session handling |
| Customer auth (Phase 4) | Phone OTP via MSG91 | Matches how your customers already reach you. Costs per SMS — budget for it |
| Payments (Phase 4) | Razorpay | Best UPI coverage in India, decent Node SDK. Cashfree is a fair alternative |
| Image storage (Phase 3) | Cloudflare R2, or a path outside the build | Free tier is generous; S3-compatible |

---

## 7. What changes in the site as it stands

- `src/data/products.ts` becomes the Phase 3 **seed script**, not the live source. It
  does not get thrown away — it gets loaded into the database once.
- Product pages move from `generateStaticParams` to ISR. Still fast, still cached,
  but no longer frozen at build time.
- `/api/contact` writes to `enquiries` instead of the log.
- `.env` grows: `DATABASE_URL`, `AUTH_SECRET`, and later the gateway keys. None of
  them go in the repo.
- A `/admin` section appears, which must be `noindex` and behind auth.

Nothing already built gets wasted. The site's public surface stays as it is.

---

## 8. Things that are not code

Worth saying out loud, because they are the parts that actually hold projects up:

- A payment gateway needs a **registered business, PAN, and a settlement bank
  account**. Allow a couple of weeks for KYC.
- Someone has to **open the admin panel every day**. A shop that silently collects
  orders nobody packs is worse than WhatsApp.
- Refunds, chargebacks and "where is my parcel" become your problem in a way they are
  not when the whole transaction is a conversation.
- The database needs **backups**. hPanel has automatic backups on most plans — check
  the retention, and take a manual export before any migration.
