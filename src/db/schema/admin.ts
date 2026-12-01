import { sql } from 'drizzle-orm';
import {
  boolean,
  datetime,
  index,
  int,
  json,
  mysqlEnum,
  mysqlTable,
  varchar,
} from 'drizzle-orm/mysql-core';

/* ==================================================================
 *  Admin accounts and sessions - phase 2c of docs/DATA-MODEL.md
 * ================================================================== */

export const adminUsers = mysqlTable('admin_users', {
  id: int('id').autoincrement().primaryKey(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  name: varchar('name', { length: 120 }).notNull(),

  /**
   * scrypt, with its parameters embedded so they can be raised later
   * without invalidating existing hashes. Never a plain digest.
   */
  passwordHash: varchar('password_hash', { length: 255 }).notNull(),

  role: mysqlEnum('role', ['owner', 'staff']).notNull().default('staff'),

  /* ----------------------------------------------------------------
   *  Two-factor
   *  ----------------------------------------------------------------
   *  The shared secret is SEALED with src/lib/secret-box.ts before it
   *  is written, so the column holds ciphertext and the key lives in
   *  the environment. Anyone who gets a copy of this database - a
   *  stolen backup, a misconfigured export - cannot generate codes
   *  from it, which is most of the value of having 2FA at all.
   *
   *  totpEnabledAt is the switch. A secret can exist while enrolment
   *  is half-finished; it only counts once a code has been confirmed.
   * ---------------------------------------------------------------- */
  totpSecret: varchar('totp_secret', { length: 255 }),
  totpEnabledAt: datetime('totp_enabled_at', { mode: 'date' }),

  /** Set while an account is locked out after repeated failures. */
  failedAttempts: int('failed_attempts').notNull().default(0),
  lockedUntil: datetime('locked_until', { mode: 'date' }),

  lastLoginAt: datetime('last_login_at', { mode: 'date' }),
  createdAt: datetime('created_at', { mode: 'date' })
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
  updatedAt: datetime('updated_at', { mode: 'date' })
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
  deletedAt: datetime('deleted_at', { mode: 'date' }),
});

export const adminSessions = mysqlTable(
  'admin_sessions',
  {
    id: int('id').autoincrement().primaryKey(),

    /**
     * SHA-256 of the cookie value, never the value itself. Someone who
     * reads this table cannot mint a working cookie from it.
     */
    tokenHash: varchar('token_hash', { length: 64 }).notNull().unique(),

    /* A session that exists but is not yet usable: the password was
     * right, the six-digit code has not been given. getSessionUser
     * refuses these, so the cookie proves nothing on its own.
     *
     * Modelled as a flag on a session rather than a separate
     * challenges table so it inherits the expiry and the cleanup job
     * that sessions already have - a half-finished login that is
     * never completed simply ages out. */
    pendingTotp: boolean('pending_totp').notNull().default(false),

    userId: int('user_id')
      .notNull()
      .references(() => adminUsers.id, { onDelete: 'cascade' }),

    expiresAt: datetime('expires_at', { mode: 'date' }).notNull(),
    lastSeenAt: datetime('last_seen_at', { mode: 'date' })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    createdAt: datetime('created_at', { mode: 'date' })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index('admin_sessions_user_idx').on(table.userId),
    index('admin_sessions_expires_idx').on(table.expiresAt),
  ],
);

/** Who changed what. Append-only. */
export const auditLog = mysqlTable(
  'audit_log',
  {
    id: int('id').autoincrement().primaryKey(),
    actorId: int('actor_id'),
    actorEmail: varchar('actor_email', { length: 255 }),
    action: varchar('action', { length: 60 }).notNull(),
    entityType: varchar('entity_type', { length: 60 }),
    entityId: varchar('entity_id', { length: 60 }),
    diff: json('diff'),
    createdAt: datetime('created_at', { mode: 'date' })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [index('audit_log_created_idx').on(table.createdAt)],
);

export type AdminUser = typeof adminUsers.$inferSelect;
export type AdminSession = typeof adminSessions.$inferSelect;

/* ==================================================================
 *  Recovery codes
 *  ------------------------------------------------------------------
 *  The way back in when the phone is lost.
 *
 *  Hashed with the same scrypt used for passwords, never stored
 *  readable - a recovery code IS a password, and one that bypasses
 *  the second factor entirely, so it deserves the same treatment.
 *
 *  One row per code, deleted the moment it is used. A used code must
 *  never work twice: someone reading it over your shoulder, or
 *  finding the printout, gets one chance at a code that is already
 *  gone.
 * ================================================================== */

export const adminRecoveryCodes = mysqlTable(
  'admin_recovery_codes',
  {
    id: int('id').autoincrement().primaryKey(),
    userId: int('user_id')
      .notNull()
      .references(() => adminUsers.id, { onDelete: 'cascade' }),
    codeHash: varchar('code_hash', { length: 255 }).notNull(),
    usedAt: datetime('used_at', { mode: 'date' }),
    createdAt: datetime('created_at', { mode: 'date' })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [index('admin_recovery_codes_user_idx').on(table.userId)],
);
