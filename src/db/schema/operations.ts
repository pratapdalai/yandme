import { sql } from 'drizzle-orm';
import {
  datetime,
  index,
  int,
  json,
  mysqlEnum,
  mysqlTable,
  primaryKey,
  text,
  varchar,
} from 'drizzle-orm/mysql-core';

/* ==================================================================
 *  Operational tables - phase 1 of docs/DATA-MODEL.md
 *  ------------------------------------------------------------------
 *  Everything a visitor sends us that is not an order. Before this,
 *  contact form submissions went to the server log and were lost on
 *  the next restart.
 *
 *  Conventions (see docs/DATA-MODEL.md section 2):
 *    - datetime, not timestamp: MySQL's TIMESTAMP dies in 2038.
 *      Always written in UTC; the pool is pinned to UTC in client.ts.
 *    - metadata JSON on every substantial table, so small additions
 *      do not become migrations.
 * ================================================================== */

/** Contact form submissions. */
export const enquiries = mysqlTable(
  'enquiries',
  {
    id: int('id').autoincrement().primaryKey(),

    name: varchar('name', { length: 120 }).notNull(),
    email: varchar('email', { length: 255 }).notNull(),
    phone: varchar('phone', { length: 32 }),
    topic: varchar('topic', { length: 120 }),
    message: text('message').notNull(),

    /** Where it came from: 'contact_form', 'product_page', 'instagram'. */
    source: varchar('source', { length: 60 }).notNull().default('contact_form'),

    status: mysqlEnum('status', ['new', 'replied', 'closed'])
      .notNull()
      .default('new'),

    metadata: json('metadata'),

    createdAt: datetime('created_at', { mode: 'date' })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    handledAt: datetime('handled_at', { mode: 'date' }),
    handledBy: varchar('handled_by', { length: 120 }),
  },
  (table) => [
    index('enquiries_status_created_idx').on(table.status, table.createdAt),
    index('enquiries_email_idx').on(table.email),
  ],
);

export type Enquiry = typeof enquiries.$inferSelect;
export type NewEnquiry = typeof enquiries.$inferInsert;

/**
 * Mailing list.
 *
 * The consent columns follow Shopify's marketing-consent shape: a state,
 * an opt-in level, when it changed and where it came from. That is also
 * what the DPDP Act expects you to be able to produce on request.
 */
export const newsletterSubscribers = mysqlTable(
  'newsletter_subscribers',
  {
    id: int('id').autoincrement().primaryKey(),

    email: varchar('email', { length: 255 }).notNull().unique(),

    status: mysqlEnum('status', ['pending', 'subscribed', 'unsubscribed'])
      .notNull()
      .default('subscribed'),

    optInLevel: mysqlEnum('opt_in_level', [
      'single_opt_in',
      'confirmed_opt_in',
      'unknown',
    ])
      .notNull()
      .default('single_opt_in'),

    /** Random, unguessable - used for confirm and unsubscribe links. */
    token: varchar('token', { length: 64 }).notNull().unique(),

    source: varchar('source', { length: 60 }).notNull().default('footer'),

    consentUpdatedAt: datetime('consent_updated_at', { mode: 'date' })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    confirmedAt: datetime('confirmed_at', { mode: 'date' }),
    unsubscribedAt: datetime('unsubscribed_at', { mode: 'date' }),

    metadata: json('metadata'),

    createdAt: datetime('created_at', { mode: 'date' })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    updatedAt: datetime('updated_at', { mode: 'date' })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [index('newsletter_status_idx').on(table.status)],
);

export type NewsletterSubscriber = typeof newsletterSubscribers.$inferSelect;
export type NewNewsletterSubscriber = typeof newsletterSubscribers.$inferInsert;

/**
 * When each background job last ran.
 *
 * Hostinger stops the app process when it is idle, so there is nowhere
 * for a long-running timer to live. Jobs are therefore run
 * opportunistically on requests that care about their result, and this
 * table is what stops them running on every single one.
 */
export const jobRuns = mysqlTable('job_runs', {
  name: varchar('name', { length: 60 }).primaryKey(),
  lastRunAt: datetime('last_run_at', { mode: 'date' })
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
  lastResult: json('last_result'),
});

export type JobRun = typeof jobRuns.$inferSelect;

/**
 * Editable site settings.
 *
 * One row per setting, the value held as JSON so a string, a number and
 * a list of trust points can all live here without a column each.
 *
 * src/config/site.ts stays as the DEFAULTS and the type shape; these
 * rows override it. That means an empty table, or a database that
 * cannot be reached during a build, still produces a working site
 * rather than a blank one.
 */
export const settings = mysqlTable('settings', {
  // Not "key": KEY is reserved in MySQL and only works while every
  // query remembers to quote it.
  settingKey: varchar('setting_key', { length: 60 }).primaryKey(),
  value: json('value'),
  updatedAt: datetime('updated_at', { mode: 'date' })
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
  updatedBy: varchar('updated_by', { length: 255 }),
});

export type Setting = typeof settings.$inferSelect;

/* ==================================================================
 *  Rate limits
 *  ------------------------------------------------------------------
 *  One row per (bucket, window). A bucket is something like
 *  "login:ip:1.2.3.4" or "checkout:session:abc"; the window is the
 *  start of the fixed slice of time the count belongs to.
 *
 *  In the database rather than in process memory, because an
 *  in-memory Map forgets everything when the app restarts - which on
 *  Hostinger is whenever the site has been idle - and does not exist
 *  at all for a second instance. A counter that resets when an
 *  attacker is halfway through is not a limit.
 *
 *  Chosen over Redis deliberately: this database is already here,
 *  already backed up and costs nothing more. At this traffic the
 *  extra few milliseconds are invisible. If the shop ever outgrows
 *  it, only src/lib/rate-limit.ts has to change.
 *
 *  Rows are disposable; the maintenance job clears old windows.
 * ================================================================== */

export const rateLimits = mysqlTable(
  'rate_limits',
  {
    /* The bucket and window together are the identity of a counter,
     * so they are the primary key: two requests arriving at the same
     * instant cannot create two rows and each count half the traffic. */
    bucket: varchar('bucket', { length: 160 }).notNull(),
    windowStart: datetime('window_start').notNull(),
    hits: int('hits').notNull().default(0),
    expiresAt: datetime('expires_at').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.bucket, table.windowStart] }),
    index('rate_limits_expires_idx').on(table.expiresAt),
  ],
);

/* ==================================================================
 *  Data requests
 *  ------------------------------------------------------------------
 *  Someone asking to see, correct or delete what we hold about them.
 *
 *  The DPDP Act 2023 gives every person those rights, and the DPDP
 *  Rules 2025 require a route to exercise them and a grievance that
 *  gets answered. A queue in the admin panel is that route: a request
 *  arrives here, a human acts on it, and the row records what was
 *  done and when - which is the part that matters if anyone ever asks
 *  whether the obligation was met.
 *
 *  The request itself contains personal data, so it is subject to the
 *  same retention rules as everything else. Rows are purged by the
 *  maintenance job once they have been closed long enough to be
 *  auditable.
 * ================================================================== */

export const dataRequests = mysqlTable(
  'data_requests',
  {
    id: int('id').autoincrement().primaryKey(),

    /** A reference the person can quote back to us. */
    reference: varchar('reference', { length: 24 }).notNull().unique(),

    kind: mysqlEnum('kind', ['access', 'correction', 'erasure', 'grievance'])
      .notNull()
      .default('erasure'),

    /* How we find their records. Email is required because it is the
     * only identifier every route through the site captures. */
    email: varchar('email', { length: 255 }).notNull(),
    phone: varchar('phone', { length: 32 }),
    name: varchar('name', { length: 120 }),
    /** Their own words. Shown to whoever handles it. */
    detail: text('detail'),

    status: mysqlEnum('status', [
      'received',
      'in_progress',
      'completed',
      'refused',
    ])
      .notNull()
      .default('received'),

    /* What was actually done, and why - especially for a refusal.
     * "We kept the invoice because tax law requires it" is a sentence
     * that has to survive longer than anyone's memory of typing it. */
    resolutionNote: text('resolution_note'),

    handledBy: varchar('handled_by', { length: 120 }),
    handledAt: datetime('handled_at', { mode: 'date' }),

    metadata: json('metadata'),

    createdAt: datetime('created_at', { mode: 'date' })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    updatedAt: datetime('updated_at', { mode: 'date' })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index('data_requests_status_idx').on(table.status, table.createdAt),
    index('data_requests_email_idx').on(table.email),
  ],
);

export type DataRequest = typeof dataRequests.$inferSelect;
