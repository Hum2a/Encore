import { jsonb, index, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { users } from './auth.js';

/** Staff contact inbox — enquiries and bug reports (owner/withAdminDb only). */
export const contactSubmissions = pgTable(
  'contact_submissions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ticketNumber: text('ticket_number').notNull(),
    kind: text('kind').notNull(),
    status: text('status').notNull().default('new'),
    name: text('name'),
    email: text('email').notNull(),
    subject: text('subject').notNull(),
    body: text('body').notNull(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    sessionId: uuid('session_id'),
    ipHash: text('ip_hash'),
    userAgent: text('user_agent'),
    diagnostics: jsonb('diagnostics'),
    notifyStatus: text('notify_status').notNull().default('skipped'),
    confirmStatus: text('confirm_status').notNull().default('skipped'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .notNull()
      .defaultNow(),
    resolvedAt: timestamp('resolved_at', { withTimezone: true, mode: 'string' }),
    resolvedBy: uuid('resolved_by').references(() => users.id, { onDelete: 'set null' }),
  },
  (t) => [
    uniqueIndex('contact_submissions_ticket_uidx').on(t.ticketNumber),
    index('contact_submissions_kind_status_idx').on(t.kind, t.status),
    index('contact_submissions_created_idx').on(t.createdAt),
    index('contact_submissions_email_idx').on(t.email),
  ],
);

/** Admin-configurable staff To addresses for contact notifications. */
export const contactNotifyEmails = pgTable(
  'contact_notify_emails',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    kind: text('kind').notNull(),
    email: text('email').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .notNull()
      .defaultNow(),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
  },
  (t) => [
    uniqueIndex('contact_notify_emails_kind_email_uidx').on(t.kind, t.email),
    index('contact_notify_emails_kind_idx').on(t.kind),
  ],
);
