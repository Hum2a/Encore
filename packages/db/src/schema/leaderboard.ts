import {
  boolean,
  date,
  index,
  integer,
  smallint,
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

/**
 * Summit: first official battle per user and day (section 10.3). Ranked by
 * score desc, turns asc, completed_at asc. `hidden` is a staff moderation flag.
 */
export const leaderboardBattleDaily = pgTable(
  'leaderboard_battle_daily',
  {
    gameId: text('game_id').notNull(),
    date: date('date', { mode: 'string' }).notNull(),
    /** `easy` | `medium` | `hard` (CHECK in SQL, 0019): one board per tier. */
    difficulty: text('difficulty').notNull().default('medium'),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    score: integer('score').notNull(),
    turns: integer('turns').notNull(),
    left: smallint('mons_left').notNull(),
    hpPermille: smallint('hp_permille').notNull(),
    redKos: smallint('red_kos').notNull(),
    /** `won` | `lost` | `draw` (CHECK in SQL). */
    outcome: text('outcome').notNull(),
    playId: uuid('play_id').notNull(),
    hidden: boolean('hidden').notNull().default(false),
    /** The coach was used (0018); marked on the board. */
    coached: boolean('coached').notNull().default(false),
    completedAt: timestamp('completed_at', { withTimezone: true, mode: 'string' }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.gameId, t.date, t.difficulty, t.userId] }),
    // Rank order (score DESC in SQL).
    index('leaderboard_battle_daily_rank_idx').on(
      t.gameId,
      t.date,
      t.difficulty,
      t.score,
      t.turns,
      t.completedAt,
    ),
  ],
);

/** Summit: calendar-month rollup of official battles (`month` = `yyyy-mm`). */
export const leaderboardBattleSeason = pgTable(
  'leaderboard_battle_season',
  {
    gameId: text('game_id').notNull(),
    /** One season per tier (0019). */
    difficulty: text('difficulty').notNull().default('medium'),
    month: text('month').notNull(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    points: integer('points').notNull().default(0),
    daysPlayed: integer('days_played').notNull().default(0),
    wins: integer('wins').notNull().default(0),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.gameId, t.difficulty, t.month, t.userId] }),
    index('leaderboard_battle_season_points_idx').on(t.gameId, t.difficulty, t.month, t.points),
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
