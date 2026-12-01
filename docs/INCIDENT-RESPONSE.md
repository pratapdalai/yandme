# If you think customer data has leaked

This is the plan for a suspected personal-data breach: a database copy
taken, an admin account used by someone who should not have it, customer
details found somewhere they should not be.

It is written to be followed by someone who is frightened and in a hurry.
Read it top to bottom; do not skip to the end.

> **The legal notification details in Step 4 are marked TODO and must be
> confirmed with a lawyer before you rely on them.** Everything else here
> is operational and can be acted on immediately.

---

## Step 0 — Before anything else

**Do not delete anything.** Not logs, not the compromised account, not
the suspicious order. Deleting evidence is the single most common and
most damaging reflex, and it destroys your ability to work out what
happened or prove what did not.

Start a plain text file, right now, with the date and time of every
action you take from this point. You will not remember later.

---

## Step 1 — Contain (minutes, not hours)

1. **Sign every admin out.**
   In the database: `DELETE FROM admin_sessions;`
   Everyone, including you, is signed out immediately. Sessions are
   checked against this table on every request, so there is no cached
   access left behind.

2. **Change the database password** in hPanel, then update
   `DATABASE_URL` in the environment variables and restart the app.

3. **Rotate `SECRETS_KEY`** only if you believe the environment itself
   leaked. **Read this first:** changing it makes every stored payment
   credential unreadable. They must be re-entered in Admin → Settings
   afterwards. The site keeps working; payments will not, until you do.

4. **If an admin account is suspect**, set `deleted_at` on it rather
   than deleting the row — that keeps the audit trail attached to it.

5. **Take the site down only if data is actively leaking.** An outage
   is itself harm to customers. A read-only compromise usually does not
   justify one.

---

## Step 2 — Work out what happened

Sources, in the order they are usually useful:

- **`audit_log`** — every admin sign-in, failed sign-in, order change,
  price change and data erasure, with who and when.
- **`admin_sessions`** — before you clear it, note `created_at` and
  `last_seen_at`. Take a copy of the table first.
- **Hostinger access logs** — in hPanel. Look for requests to `/admin`
  from addresses you do not recognise.
- **`rate_limits`** — a bucket with a high count shows someone trying
  repeatedly.

Write down, in the file you started:

- **What** data: names, addresses, phone numbers, order history? Note
  that this site stores **no card numbers** — payment is confirmed
  outside it — which materially reduces the severity.
- **How many** people are affected.
- **When** it started and whether it has stopped.
- **How** they got in, if you can tell.

---

## Step 3 — Fix the hole

Do not restore service until you can say what the hole was. If you
cannot say, assume credentials leaked: rotate every secret, force new
passwords on every admin account, and turn on two-factor authentication
for all of them (Admin → Security).

---

## Step 4 — Notify

> ### TODO — confirm all of this with a lawyer before relying on it
>
> The Digital Personal Data Protection Act 2023 and the DPDP Rules 2025
> require a Data Fiduciary to notify **both** the affected people and the
> **Data Protection Board of India** of a personal data breach.
>
> **Our understanding, which must be checked:**
>
> - Notification to affected people is expected **without delay**, in
>   plain language, describing what happened, what it means for them,
>   and what they should do.
> - Notification to the Board is expected promptly, with a fuller
>   account to follow. **Sources disagree on the exact deadline** — 72
>   hours is widely cited but we have not verified it against the
>   Gazette text (G.S.R. 846(E)).
> - Most DPDP obligations take full effect on **13 May 2027**. What is
>   required of you *before* that date needs legal confirmation.
>
> **Ask the lawyer specifically:** the exact deadline and format for
> notifying the Board; whether a breach of this size and type is
> notifiable at all; and whether anything is owed to customers beyond
> notification.
>
> Confirm this once and write the answers in here, replacing this
> block. Do not leave the next person to find this out mid-incident.

**What you can do without waiting for legal advice:** draft the message
to customers. Plain language, no euphemism. What happened, what of
theirs was involved, what you have done, what they should do, and who
to contact. Have it ready.

---

## Step 5 — Afterwards

- Write up what happened and what you changed, and keep it. The Act
  expects you to be able to show you responded.
- Fix the cause properly, not just the symptom.
- If the cause was a missing control, add it and add a test for it.

---

## Things to have ready before you need them

- [ ] **A recent database backup you have actually restored.** A backup
      nobody has tested is a guess. Try one now; it takes an hour.
- [ ] **`SECRETS_KEY` written down somewhere offline.** If it is only in
      hPanel and you lose hPanel, every stored payment credential is gone.
- [ ] **Two-factor on every admin account** (Admin → Security), and on
      your Hostinger, domain registrar and GitHub accounts.
- [ ] **The grievance officer's details filled in** in
      `src/config/site.ts`. They are currently blank, so the footer
      omits them.
- [ ] **A lawyer's number**, found before you need it.

---

## What this site does and does not hold

Useful when assessing severity — know this before an incident, not during:

| Data | Held? | Where |
|---|---|---|
| Names, addresses, phone numbers | Yes | `customers`, `orders` |
| Email addresses | Yes, optional | `customers`, `orders`, `newsletter_subscribers` |
| Order history and amounts | Yes | `orders`, `order_line_items` |
| **Card numbers** | **No** | Never collected; payment is confirmed on WhatsApp |
| **Passwords** | Hashes only | `admin_users`, scrypt |
| Payment gateway credentials | Encrypted | `settings`, AES-256-GCM, key in the environment |
| Customer accounts/logins | None exist | Guest checkout only |
