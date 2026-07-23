import {
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { users } from './auth.js';

/** Staff action audit trail (admin panel mutations). */
export const adminAudit = pgTable(
  'admin_audit',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    actorUserId: uuid('actor_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    action: text('action').notNull(),
    targetType: text('target_type'),
    targetId: text('target_id'),
    meta: jsonb('meta').$type<Record<string, unknown>>(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index('admin_audit_actor_idx').on(t.actorUserId),
    index('admin_audit_created_idx').on(t.createdAt),
    index('admin_audit_action_idx').on(t.action),
  ],
);

/** Auth transactional email send log (no bodies/links stored). */
export const emailEvents = pgTable(
  'email_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    kind: text('kind').notNull(),
    toEmail: text('to_email').notNull(),
    status: text('status').notNull(),
    providerId: text('provider_id'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index('email_events_kind_idx').on(t.kind),
    index('email_events_created_idx').on(t.createdAt),
    index('email_events_to_idx').on(t.toEmail),
  ],
);
