import { sql } from 'drizzle-orm';
import {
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
