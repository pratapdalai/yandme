# Data model & storage plan

The database behind You & Me: catalogue, customers, carts, orders, payments,
fulfilment and returns.

**Status: specification. Nothing is built yet.**

This revision follows the conventions used by Shopify, Medusa and Vendure rather than
inventing a structure. Where I deliberately diverge from them, it is marked and
justified. Where something comes from my own judgement rather than those sources —
notably the Indian GST handling — it is marked as such.

---

## 1. What this is modelled on

| Source | What was read | What we take |
| --- | --- | --- |
| **Shopify** Admin GraphQL reference | `Product`, `ProductVariant`, `Order`, `LineItem`, `Customer` | Two independent status axes, tax lines, discount allocations, snapshotting on line items, marketing-consent shape |
| **Medusa v2** commerce modules | product, order, inventory concepts; payment | Inventory reservation model, payment/capture/refund as ledger records, `metadata` columns |
| **Vendure** entity reference | entity index, `Order` | Integer money, order `code` vs `id`, addresses as JSON snapshots, shipping as its own line |

All three agree on the shape of the core. That agreement is the reason to copy it.

### Where my first draft was wrong

Worth stating plainly, because these are the expensive kind of mistakes:

1. **Tax was missing entirely.** Shopify carries `taxLines` on both the order and
   every line item, plus a `taxesIncluded` flag. For an Indian store this is not
   optional — you need a GST breakdown on every invoice.
2. **Size was hard-coded as the variant axis.** All three platforms model options
   generically: `Product → ProductOption → ProductOptionValue → ProductVariant`. The
   moment You & Me sells one piece in two colourways, a `size` column is a migration.
3. **One `status` column was too few.** Shopify splits `displayFinancialStatus`
   (paid, partially_refunded, refunded, voided…) from `displayFulfillmentStatus`
   (unfulfilled, partial, fulfilled) from `returnStatus`. A single enum cannot express
   "paid, half shipped, one item being returned" — which is an ordinary Tuesday.
4. **Stock as a column on the variant oversells.** Medusa separates
   `stocked_quantity` from `reserved_quantity` and creates a reservation row when an
   order is placed. Available = stocked − reserved. Without that, two people buying
   the last size M both succeed.

---

## 2. Conventions applied throughout

**Money is an integer count of paise.** Vendure stores money as integers via its
`@Money()` decorator and we do the same: `total_paise INT`. Never `FLOAT`, never
`DECIMAL`. `₹5,890` is `589000`.

> *Deliberate divergence:* Shopify wraps every order amount in a `MoneyBag` holding
> both shop and presentment currency. That exists for multi-currency merchants. You & Me
> sells in INR only, so we keep one integer column and a `currency_code CHAR(3)` for
> the day that changes.

**Customers never see a primary key.** Vendure: the order `code` is "intended for
customer-facing references"; Shopify has `name` (`#1001`) separate from `id`. Orders
get `order_number` (`YM-2026-0041`).

**Addresses are JSON snapshots on the order,** not foreign keys. Vendure stores
`shippingAddress` and `billingAddress` as `simple-json`; Shopify returns them nested
on the order. People move house; invoices must not.

**Line items snapshot the sale.** Shopify's `LineItem.title` and `variantTitle` are
documented as "at time of order creation". We copy name, SKU, variant title and unit
price onto the line, and make the product reference nullable so archiving a product
never breaks an old order.

**Money movements are an append-only ledger.** Shopify has `OrderTransaction`;
Medusa has `Payment` plus separate `Capture` and `Refund` records, and states that the
transactions must sum to the order total or there is an outstanding amount. We copy
that: a transaction row per authorise / capture / refund / void.

**Every substantial table gets `metadata JSON`** — Medusa puts a `metadata` column on
almost everything. It is the pressure valve that stops small additions becoming
migrations.

**Soft delete via `deleted_at`,** plus `created_at` / `updated_at` everywhere.
Deleting a customer must not destroy order history you are required to keep for tax.

Character set `utf8mb4` / `utf8mb4_unicode_ci`. Timestamps stored UTC, displayed IST.

---

## 3. Catalogue

```
categories
  id, slug UNIQUE, label, title, blurb, image_path, position,
  seo_title, seo_description, metadata JSON,
  created_at, updated_at, deleted_at

products
  id, handle UNIQUE,                    -- Shopify calls the slug a "handle"
  title, subtitle, description, summary,
  category_id -> categories.id NULL,
  status ENUM('draft','active','archived') DEFAULT 'draft',
  vendor, product_type,
  hsn_code,                             -- India: needed on a GST invoice
  tax_rate_bp INT,                       -- basis points: 500 = 5%, 1200 = 12%
  taxes_included BOOL DEFAULT 1,         -- Indian MRP is tax-inclusive
  made_to_order BOOL, lead_time_days INT NULL,
  care JSON, details JSON, model_note,
  badge ENUM('new','bestseller','limited','last_few') NULL,
  featured BOOL DEFAULT 0, position INT,
  seo_title, seo_description, metadata JSON,
  published_at NULL, created_at, updated_at, deleted_at
  INDEX (status, category_id), INDEX (featured, position)

product_options                          -- "Size", "Colour"
  id, product_id -> products.id, name, position
  UNIQUE (product_id, name)

product_option_values                    -- "S", "M", "Ecru"
  id, option_id -> product_options.id, value, position
  UNIQUE (option_id, value)

product_variants
  id, product_id -> products.id,
  title,                                 -- "M" or "M / Ecru"
  sku UNIQUE, barcode NULL, position INT,
  price_paise INT, compare_at_price_paise INT NULL,
  inventory_policy ENUM('deny','continue') DEFAULT 'deny',
  taxable BOOL DEFAULT 1,
  weight_grams INT NULL,
  is_active BOOL DEFAULT 1,
  metadata JSON, created_at, updated_at, deleted_at
  INDEX (product_id, position)

variant_option_values                    -- the join Shopify calls "selectedOptions"
  variant_id -> product_variants.id,
  option_value_id -> product_option_values.id
  PRIMARY KEY (variant_id, option_value_id)

product_images
  id, product_id -> products.id, variant_id NULL,
  path, alt, position, width, height
  INDEX (product_id, position)
```

`inventory_policy` is Shopify's name for "may a customer order this when it is out of
stock" — `continue` is how you take backorders on a made-to-order piece.

`tax_rate_bp` in basis points keeps GST rates as integers too. Indian apparel sits at
5% below ₹1,000 and 12% above, so the rate genuinely varies by product.

---

## 4. Inventory

Taken from Medusa, which is the clearest of the three on this.

```
inventory_items
  id, variant_id -> product_variants.id UNIQUE,
  sku, requires_shipping BOOL DEFAULT 1,
  metadata JSON

inventory_levels
  id, inventory_item_id -> inventory_items.id,
  location_id -> stock_locations.id,
  stocked_quantity INT DEFAULT 0,
  reserved_quantity INT DEFAULT 0,
  incoming_quantity INT DEFAULT 0
  UNIQUE (inventory_item_id, location_id)

inventory_reservations
  id, inventory_item_id, location_id,
  quantity INT,
  line_item_id NULL, order_id NULL,
  expires_at NULL,                       -- release abandoned carts
  created_at

stock_locations
  id, name, address JSON, is_default BOOL
```

**Available = `stocked_quantity` − `reserved_quantity`.** Medusa: reserved stock "is
still in stock but unavailable when checking if an item is available."

A reservation row is written inside the same transaction that places the order, with
`SELECT … FOR UPDATE` on the level row. That is what stops two customers buying the
last size M. Cart-stage reservations get an `expires_at` so abandoned carts release
their hold.

`stock_locations` is one row — your studio — and exists so that a second location
later is a row, not a migration.

---

## 5. Customers

```
customers
  id,
  phone_e164 UNIQUE NULL,                -- '+919876543210'
  email UNIQUE NULL,
  first_name, last_name,
  state ENUM('guest','enabled','invited','disabled') DEFAULT 'guest',
  note,                                  -- your notes: "prefers longer hems"
  tags JSON,
  metadata JSON,
  created_at, updated_at, deleted_at

customer_consents                        -- Shopify's shape, one row per channel
  id, customer_id -> customers.id,
  channel ENUM('email','sms','whatsapp'),
  state ENUM('subscribed','not_subscribed','pending','unsubscribed'),
  opt_in_level ENUM('single_opt_in','confirmed_opt_in','unknown'),
  consent_updated_at, source
  UNIQUE (customer_id, channel)

customer_addresses
  id, customer_id -> customers.id,
  label, first_name, last_name, phone,
  line1, line2, city, state, pincode, country CHAR(2) DEFAULT 'IN',
  is_default_shipping BOOL, is_default_billing BOOL
  INDEX (customer_id)

customer_preferences
  customer_id PRIMARY KEY -> customers.id,
  preferred_sizes JSON, preferred_categories JSON,
  measurements JSON,                     -- bust/waist/hip, for made-to-order
  updated_at

wishlist_items
  id, customer_id, variant_id, created_at
  UNIQUE (customer_id, variant_id)
```

Both phone and email are nullable-but-unique, because a WhatsApp buyer may give you
only a number and a web checkout may give you only an email. At least one is required
— enforce that in the application, since MySQL has no multi-column "at least one"
constraint.

Consent is a row with a state, an opt-in level, a timestamp and a source. That is
Shopify's model and it is also exactly what the DPDP Act expects you to be able to
produce.

---

## 6. Carts

Medusa keeps `Cart` separate from `Order`; Vendure uses one entity with an `active`
flag. **We follow Medusa** — a separate table keeps the orders table clean and makes
"delete abandoned carts after 30 days" a one-line job.

```
carts
  id, token UNIQUE,                      -- the cookie value
  customer_id NULL, email NULL, phone NULL,
  currency_code CHAR(3) DEFAULT 'INR',
  shipping_address JSON NULL, billing_address JSON NULL,
  discount_code NULL,
  completed_at NULL, abandoned_at NULL,
  metadata JSON, created_at, updated_at
  INDEX (customer_id), INDEX (completed_at)

cart_items
  id, cart_id -> carts.id,
  variant_id -> product_variants.id,
  quantity INT, unit_price_paise INT,    -- captured when added
  created_at, updated_at
  UNIQUE (cart_id, variant_id)
```

---

## 7. Orders

```
orders
  id, order_number UNIQUE,               -- 'YM-2026-0041'
  customer_id -> customers.id NULL,
  email, phone,
  channel ENUM('web','whatsapp','instagram','manual'),

  -- two independent status axes, after Shopify, plus a lifecycle column
  status ENUM('open','closed','cancelled') DEFAULT 'open',
  financial_status ENUM('pending','authorized','paid','partially_paid',
                        'partially_refunded','refunded','voided','expired'),
  fulfillment_status ENUM('unfulfilled','partial','fulfilled','on_hold',
                          'restocked'),
  return_status ENUM('no_return','return_requested','in_progress',
                     'returned','return_failed') DEFAULT 'no_return',

  currency_code CHAR(3) DEFAULT 'INR',
  taxes_included BOOL DEFAULT 1,
  subtotal_paise, discount_total_paise, shipping_total_paise,
  tax_total_paise, total_paise,
  total_paid_paise, total_refunded_paise, total_outstanding_paise,

  shipping_address JSON, billing_address JSON,   -- snapshots
  customer_note, internal_note, tags JSON,
  cancel_reason NULL, cancelled_at NULL, closed_at NULL,
  placed_at, created_at, updated_at
  INDEX (status, placed_at), INDEX (customer_id), INDEX (financial_status)

order_line_items
  id, order_id -> orders.id,
  product_id NULL, variant_id NULL,      -- nullable: products get archived
  name_snapshot, title_snapshot, variant_title_snapshot, sku_snapshot,
  hsn_code_snapshot,
  unit_price_paise INT, quantity INT,
  discount_total_paise INT DEFAULT 0,
  tax_total_paise INT DEFAULT 0,
  line_total_paise INT,
  fulfilled_quantity INT DEFAULT 0,
  refunded_quantity INT DEFAULT 0,
  requires_shipping BOOL DEFAULT 1, taxable BOOL DEFAULT 1,
  metadata JSON
  INDEX (order_id)

order_shipping_lines                     -- Vendure: shipping is a line, not a column
  id, order_id, title, carrier NULL,
  price_paise INT, tax_total_paise INT, metadata JSON

order_surcharges                         -- e.g. a cash-on-delivery fee
  id, order_id, title, price_paise INT, tax_total_paise INT

tax_lines                                -- attached to a line, shipping line or order
  id, order_id,
  owner_type ENUM('line_item','shipping_line','surcharge'), owner_id,
  title,                                 -- 'CGST 6%', 'SGST 6%', 'IGST 12%'
  rate_bp INT, amount_paise INT
  INDEX (order_id, owner_type, owner_id)

discount_allocations                     -- Shopify's per-line allocation
  id, order_id, line_item_id NULL,
  discount_id NULL, code NULL,
  amount_paise INT

order_events                             -- append-only history
  id, order_id,
  type,                                  -- 'status_changed', 'note', 'email_sent'
  from_value NULL, to_value NULL, message NULL,
  actor,                                 -- admin user id, or 'system'
  created_at
  INDEX (order_id, created_at)
```

`fulfilled_quantity` and `refunded_quantity` per line come straight from Shopify's
`unfulfilledQuantity` / `refundableQuantity`. They are what make partial shipments and
partial refunds expressible at all.

---

## 8. Payments

```
payments
  id, order_id -> orders.id,
  gateway ENUM('razorpay','cashfree','manual_upi','bank_transfer','cod'),
  gateway_payment_id NULL, gateway_order_id NULL,
  method ENUM('upi','card','netbanking','wallet','emi','cod','other') NULL,
  amount_paise INT,
  status ENUM('created','authorized','captured','failed','cancelled'),
  failure_reason NULL,
  gateway_payload JSON,                  -- the webhook body, for disputes
  created_at, updated_at
  UNIQUE (gateway, gateway_payment_id)
  INDEX (order_id)

order_transactions                       -- the ledger. Append-only.
  id, order_id, payment_id NULL,
  kind ENUM('authorization','capture','sale','refund','void'),
  amount_paise INT,                      -- always positive; `kind` gives direction
  status ENUM('pending','success','failure'),
  gateway_reference NULL,
  processed_at, created_at
  INDEX (order_id, processed_at)

refunds
  id, order_id, payment_id NULL,
  amount_paise INT, reason, note,
  gateway_refund_id NULL,
  status ENUM('pending','processed','failed'),
  created_by, created_at

refund_line_items                        -- which items came back, and whether restocked
  id, refund_id -> refunds.id,
  line_item_id -> order_line_items.id,
  quantity INT, amount_paise INT, restock BOOL DEFAULT 1
```

The invariant Medusa states explicitly, and worth enforcing in code: **the
transactions must sum to the order total, or there is an outstanding amount.**
`orders.total_outstanding_paise` is that sum, cached for queries.

### The hard rule

**No payment instrument is ever stored.** No card number, no CVV, no expiry, no UPI
PIN — not encrypted, not hashed, not "just for a moment". You store the gateway's
identifiers and the webhook payload. The gateway holds the instrument; that is the
service you are buying. Storing card data drags a two-person label into PCI-DSS scope,
and there is no version of that which ends well.

`manual_upi` is a first-class gateway here because most early orders will be a UPI
transfer you eyeball and confirm. Record the UTR reference — never anyone's UPI ID or
bank details.

---

## 9. Fulfilment & returns

```
fulfillments
  id, order_id -> orders.id,
  location_id -> stock_locations.id,
  status ENUM('pending','shipped','delivered','cancelled','failed'),
  carrier, tracking_number, tracking_url,
  shipped_at NULL, delivered_at NULL,
  created_at

fulfillment_items                        -- partial shipments
  id, fulfillment_id -> fulfillments.id,
  line_item_id -> order_line_items.id,
  quantity INT

returns
  id, order_id, rma_number UNIQUE,
  status ENUM('requested','approved','in_transit','received',
              'inspected','completed','rejected'),
  reason, customer_note, internal_note,
  refund_id NULL,
  requested_at, received_at, created_at

return_items
  id, return_id, line_item_id, quantity INT,
  reason, condition ENUM('resellable','damaged','unknown') NULL
```

Medusa and Vendure both model fulfilment as its own entity with a join to lines rather
than a column on the order, because a single order can ship in two parcels on two days
— which is routine once a made-to-order piece is in the same basket as a stocked one.

---

## 10. Discounts

```
discounts
  id, code UNIQUE NULL,                  -- NULL = automatic discount
  title,
  type ENUM('percentage','fixed_amount','free_shipping'),
  value_bp INT NULL, value_paise INT NULL,
  applies_to ENUM('order','product','category'),
  target_ids JSON NULL,
  minimum_subtotal_paise NULL,
  usage_limit NULL, usage_limit_per_customer NULL, used_count INT DEFAULT 0,
  starts_at, ends_at NULL, is_active BOOL,
  created_at

discount_redemptions
  id, discount_id, order_id, customer_id NULL, amount_paise, created_at
```

---

## 11. Operations & admin

```
enquiries                                -- the contact form, which today goes to a log
  id, name, email, phone, topic, message,
  source, status ENUM('new','replied','closed'),
  created_at, handled_at, handled_by

newsletter_subscribers
  id, email UNIQUE, token,
  confirmed_at NULL, unsubscribed_at NULL, created_at

admin_users
  id, email UNIQUE, name, password_hash,
  role ENUM('owner','staff'),
  last_login_at, created_at, deleted_at

sessions
  id, user_id, expires_at, created_at

audit_log                                -- who changed what in the admin
  id, actor_id, entity_type, entity_id, action, diff JSON, created_at
```

Password hashing is **argon2id** (bcrypt is acceptable). Two accounts, one each.

---

## 12. GST — my own addition, not from those platforms

Shopify and Medusa give the *shape* (tax lines with a title, a rate and an amount).
The Indian specifics below are my own and should be confirmed with your accountant
before you issue a single invoice.

- **Apparel GST is price-dependent.** Roughly: 5% below ₹1,000, 12% at or above.
  That is why `tax_rate_bp` lives on the product, not in a global setting.
- **Intra-state vs inter-state.** Shipping within Odisha produces two tax lines,
  CGST and SGST at half the rate each. Shipping outside Odisha produces one IGST line
  at the full rate. The split is decided by comparing the shipping state to your
  registered state, at the moment the order is placed — and must be stored, not
  recomputed later.
- **HSN code per product** is required on the invoice. Hence `products.hsn_code`, and
  a snapshot of it on the line item.
- **Prices are tax-inclusive** in Indian retail, hence `taxes_included = 1`. The tax
  amount is then *extracted* from the price, not added to it:
  `tax = round(price × rate ÷ (10000 + rate))` with `rate` in basis points.
- Invoice numbers must be sequential, gapless and per financial year. Keep them in a
  separate counter table, not derived from `orders.id`, because cancelled orders must
  not create gaps.

---

## 13. Build order

Each phase ships independently and leaves the site working.

| Phase | Scope | Why this order |
| --- | --- | --- |
| **1** | `enquiries`, `newsletter_subscribers`; point `/api/contact` at them | Smallest useful thing. Stops losing enquiries today, and proves the production DB connection before anything important depends on it |
| **2** | Catalogue tables + seed from `products.ts` + admin product editing + image upload | Everything downstream references variants, so this has to exist first |
| **3** | Inventory tables + reservations | Must precede checkout, or you oversell on day one |
| **4** | `customers`, `carts`, orders, lines, tax lines, `order_events`; admin order management; manual/WhatsApp orders | The shop becomes real. Orders can be recorded and tracked before a gateway exists |
| **5** | Razorpay: `payments`, `order_transactions`, webhooks, checkout | Needs business KYC done in parallel — start that paperwork during phase 2 |
| **6** | Customer accounts (phone OTP), addresses, preferences, wishlist, order history | Customer-facing polish, safe to do last |
| **7** | `fulfillments`, `returns`, `discounts` | Operational depth once there is volume to justify it |

---

## 14. Stack

| | Choice | Why |
| --- | --- | --- |
| Driver | `mysql2` | Standard, works with MariaDB |
| ORM | **Drizzle** | Pure TypeScript, no binary query engine. Prisma's engine is heavy for a shared host with a 15-minute build limit and a process that idle-stops |
| Migrations | `drizzle-kit` | Emits plain SQL you can also paste into phpMyAdmin |
| Admin auth | Auth.js v5, credentials provider | Two users; don't hand-roll sessions |
| Customer auth | Phone OTP (MSG91) | Matches how customers already reach you. Costs per SMS |
| Payments | Razorpay | Best UPI coverage in India, decent Node SDK. Cashfree is a fair alternative |
| Images | Cloudflare R2, or a path outside the build dir | See the hosting constraint below |

### Hosting constraints this design respects

- **MariaDB/MySQL only.** No PostgreSQL, MongoDB or Redis on the Unlimited plan.
- **No Redis** → sessions in the database, and any job queue is a table polled on
  request or driven by an external cron.
- **The app process idle-stops and restarts.** Connection pool of 2–5, reconnecting.
  Nothing important held in memory — note that the current rate limiter in
  `src/app/api/contact/route.ts` resets on restart, which is fine for a form and not
  fine for anything else.
- **Uploaded images must not live in the build directory.** Hostinger builds into
  `~/domains/yandm.in/hbuilds/current/nodejs` and swaps a symlink each deploy, so
  anything written inside it is gone on the next push.

---

## 15. What changes in the site as it stands

- `src/data/products.ts` becomes the **seed script**, not the live source. It is not
  wasted — it is loaded into the database once, in phase 2.
- Product pages move from build-time `generateStaticParams` to ISR with on-demand
  revalidation when an admin saves an edit. Still cached, no longer frozen.
- `/api/contact` writes to `enquiries`.
- `.env` grows `DATABASE_URL`, `AUTH_SECRET`, and later the gateway keys. None go in
  the repo.
- A `/admin` section appears — `noindex`, behind auth.

The public surface of the site does not change.

---

## 16. Not code, but on the critical path

- A payment gateway needs a **registered business, PAN and a settlement bank
  account**. KYC takes a couple of weeks. Start it during phase 2, not phase 5.
- Someone has to **open the admin panel every day**. A shop quietly collecting orders
  nobody packs is worse than WhatsApp.
- Refunds, chargebacks and "where is my parcel" become your problem in a way they are
  not when the whole transaction is a conversation.
- **Back the database up.** Check hPanel's retention, and take a manual export before
  every migration.
- GST registration and invoice format should be confirmed with an accountant before
  the first real sale.
