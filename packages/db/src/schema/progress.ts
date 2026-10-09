import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { users } from './auth.js';

/** Signed-in catalogue clears / bonus (server source of truth). */
export const userCatalogueProgress = pgTable(
  'user_catalogue_progress',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    gameId: text('game_id').notNull(),
    catalogVersion: text('catalog_version').notNull(),
    progress: jsonb('progress').notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex('user_catalogue_progress_uidx').on(t.userId, t.gameId, t.catalogVersion),
    index('user_catalogue_progress_user_idx').on(t.userId),
  ],
);

/** Signed-in in-progress boards (IndexedDB keys mirrored). */
export const userPlayStates = pgTable(
  'user_play_states',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    storageKey: text('storage_key').notNull(),
    payload: jsonb('payload').notNull(),
    progressScore: integer('progress_score').notNull().default(0),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex('user_play_states_uidx').on(t.userId, t.storageKey),
    index('user_play_states_user_idx').on(t.userId),
  ],
);
