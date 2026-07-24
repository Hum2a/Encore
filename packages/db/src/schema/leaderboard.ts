import {
  boolean,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { users } from './auth.js';

export const friendshipStatusEnum = pgEnum('friendship_status', ['pending', 'accepted', 'blocked']);

/** Public leaderboard identity (separate from auth email). */
export const leaderboardProfiles = pgTable('leaderboard_profiles', {
  userId: uuid('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  displayName: text('display_name').notNull(),
  optIn: boolean('opt_in').notNull().default(false),
  optedAt: timestamp('opted_at', { withTimezone: true, mode: 'string' }),
  hidden: boolean('hidden').notNull().default(false),
  updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' }).notNull().defaultNow(),
});

export const leaderboardDaily = pgTable(
  'leaderboard_daily',
  {
    gameId: text('game_id').notNull(),
    date: date('date', { mode: 'string' }).notNull(),
    /** Matches DB `difficulty` enum; typed as text to avoid schema cycles. */
    difficulty: text('difficulty').notNull(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    elapsedMs: integer('elapsed_ms').notNull(),
    hintsUsed: integer('hints_used').notNull().default(0),
    playId: uuid('play_id'),
    completedAt: timestamp('completed_at', { withTimezone: true, mode: 'string' }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.gameId, t.date, t.difficulty, t.userId] }),
    index('leaderboard_daily_rank_idx').on(
      t.gameId,
      t.date,
      t.difficulty,
      t.elapsedMs,
      t.hintsUsed,
      t.completedAt,
    ),
  ],
);

export const leaderboardStreaks = pgTable(
  'leaderboard_streaks',
  {
    gameId: text('game_id').notNull(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    currentStreak: integer('current_streak').notNull().default(0),
    maxStreak: integer('max_streak').notNull().default(0),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.gameId, t.userId] }),
    index('leaderboard_streaks_current_idx').on(t.gameId, t.currentStreak),
    index('leaderboard_streaks_max_idx').on(t.gameId, t.maxStreak),
  ],
);

/** Per curated catalogue puzzle best time. */
export const leaderboardCatalogue = pgTable(
  'leaderboard_catalogue',
  {
    gameId: text('game_id').notNull(),
    catalogVersion: text('catalog_version').notNull(),
    token: text('token').notNull(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    elapsedMs: integer('elapsed_ms').notNull(),
    hintsUsed: integer('hints_used').notNull().default(0),
    playId: uuid('play_id'),
    completedAt: timestamp('completed_at', { withTimezone: true, mode: 'string' }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.gameId, t.catalogVersion, t.token, t.userId] }),
    index('leaderboard_catalogue_rank_idx').on(
      t.gameId,
      t.catalogVersion,
      t.token,
      t.elapsedMs,
      t.hintsUsed,
      t.completedAt,
    ),
  ],
);

/** Aggregate curated catalogue progress (distinct clears + sum of bests). */
export const leaderboardCatalogueStats = pgTable(
  'leaderboard_catalogue_stats',
  {
    gameId: text('game_id').notNull(),
    catalogVersion: text('catalog_version').notNull(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    clears: integer('clears').notNull().default(0),
    bestTimeSumMs: integer('best_time_sum_ms').notNull().default(0),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.gameId, t.catalogVersion, t.userId] }),
    index('leaderboard_catalogue_stats_clears_idx').on(t.gameId, t.catalogVersion, t.clears),
  ],
);

export const friendships = pgTable(
  'friendships',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    requesterId: uuid('requester_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    addresseeId: uuid('addressee_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    status: friendshipStatusEnum('status').notNull().default('pending'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex('friendships_pair_uidx').on(t.requesterId, t.addresseeId),
    index('friendships_addressee_idx').on(t.addresseeId, t.status),
  ],
);
