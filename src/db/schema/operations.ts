import { sql } from 'drizzle-orm';
import {
  datetime,
  index,
  int,
  json,
  mysqlEnum,
  mysqlTable,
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
