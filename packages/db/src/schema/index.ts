import {
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import {
  authAccount,
  authLoginAttempts,
  authSession,
  authVerification,
  betterAuthSchema,
  users,
} from './auth.js';
import { adminAudit, emailEvents } from './admin.js';
import { contactNotifyEmails, contactSubmissions } from './contact.js';
import {
  analyticsAlertState,
  analyticsBotRejects,
  analyticsDailyRollups,
  analyticsDevices,
  analyticsEvents,
  analyticsPlayPaths,
  analyticsVisitors,
} from './analytics.js';
import {
  friendships,
  leaderboardBattleDaily,
  leaderboardBattleSeason,
  leaderboardCatalogue,
  leaderboardCatalogueStats,
  leaderboardDaily,
  leaderboardProfiles,
  leaderboardStreaks,
} from './leaderboard.js';
// Summit tables reference plays/sessions lazily, so this cycle is safe.
import {
  battleDailyStats,
  battleResults,
  summitDailyOverrides,
  summitPoolDrafts,
  userBadges,
} from './summit.js';
export {
  authAccount,
  authLoginAttempts,
  authSession,
  authVerification,
  betterAuthSchema,
  passkey,
  twoFactor,
  users,
} from './auth.js';
export { adminAudit, emailEvents } from './admin.js';
export { contactNotifyEmails, contactSubmissions } from './contact.js';
export {
  analyticsAlertState,
  analyticsBotRejects,
  analyticsDailyRollups,
  analyticsDevices,
  analyticsEvents,
  analyticsPlayPaths,
  analyticsVisitors,
} from './analytics.js';
export {
  friendships,
  friendshipStatusEnum,
  leaderboardBattleDaily,
  leaderboardBattleSeason,
  leaderboardCatalogue,
  leaderboardCatalogueStats,
  leaderboardDaily,
  leaderboardProfiles,
  leaderboardStreaks,
} from './leaderboard.js';
export { billingCustomers, stripeWebhookEvents, subscriptions } from './billing.js';
export { userCatalogueProgress, userPlayStates } from './progress.js';
export {
  battleDailyStats,
  battleResults,
  summitDailyOverrides,
  summitPoolDrafts,
  userBadges,
} from './summit.js';

export const difficultyEnum = pgEnum('difficulty', ['easy', 'medium', 'hard']);
export const playModeEnum = pgEnum('play_mode', ['daily', 'practice', 'archive']);
export const playStatusEnum = pgEnum('play_status', ['started', 'completed', 'failed']);

/** Encore anon / claimed play session (not Better Auth `auth_session`). */
export const sessions = pgTable(
  'sessions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .notNull()
      .defaultNow(),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true, mode: 'string' })
      .notNull()
      .defaultNow(),
  },
  (t) => [index('sessions_user_id_idx').on(t.userId)],
);

export const plays = pgTable(
  'plays',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    sessionId: uuid('session_id')
      .notNull()
      .references(() => sessions.id, { onDelete: 'cascade' }),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    gameId: text('game_id').notNull(),
    mode: playModeEnum('mode').notNull(),
    difficulty: difficultyEnum('difficulty').notNull(),
    status: playStatusEnum('status').notNull().default('started'),
    date: date('date', { mode: 'string' }),
    seed: text('seed').notNull(),
    elapsedMs: integer('elapsed_ms'),
    moves: integer('moves'),
    hintsUsed: integer('hints_used'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .notNull()
      .defaultNow(),
    completedAt: timestamp('completed_at', { withTimezone: true, mode: 'string' }),
  },
  (t) => [
    index('plays_session_game_idx').on(t.sessionId, t.gameId),
    index('plays_user_game_idx').on(t.userId, t.gameId),
    index('plays_game_date_idx').on(t.gameId, t.date),
  ],
);

export const streaks = pgTable(
  'streaks',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    sessionId: uuid('session_id')
      .notNull()
      .references(() => sessions.id, { onDelete: 'cascade' }),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    gameId: text('game_id').notNull(),
    currentStreak: integer('current_streak').notNull().default(0),
    maxStreak: integer('max_streak').notNull().default(0),
    lastCompletedDate: date('last_completed_date', { mode: 'string' }),
  },
  (t) => [
    index('streaks_session_game_idx').on(t.sessionId, t.gameId),
    index('streaks_user_game_idx').on(t.userId, t.gameId),
  ],
);

export const puzzlePool = pgTable(
  'puzzle_pool',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    gameId: text('game_id').notNull(),
    difficulty: difficultyEnum('difficulty').notNull(),
    encodedPuzzle: text('encoded_puzzle').notNull(),
    generatorVersion: integer('generator_version').notNull(),
    qualityScore: integer('quality_score'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .notNull()
      .defaultNow(),
  },
  (t) => [index('puzzle_pool_game_difficulty_idx').on(t.gameId, t.difficulty)],
);

export const dailyIndex = pgTable(
  'daily_index',
  {
    gameId: text('game_id').notNull(),
    date: date('date', { mode: 'string' }).notNull(),
    difficulty: difficultyEnum('difficulty').notNull(),
    poolId: uuid('pool_id').references(() => puzzlePool.id, { onDelete: 'set null' }),
    seed: text('seed'),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
  },
  (t) => [
    primaryKey({ columns: [t.gameId, t.date, t.difficulty] }),
    index('daily_index_game_date_difficulty_idx').on(t.gameId, t.date, t.difficulty),
  ],
);

/** Staff-authored Glyph dailies. Play path is SELECT-only; writes via owner/admin. */
export const glyphDailyOverrides = pgTable(
  'glyph_daily_overrides',
  {
    gameId: text('game_id').notNull(),
    playDate: date('play_date', { mode: 'string' }).notNull(),
    difficulty: difficultyEnum('difficulty').notNull(),
    answers: text('answers').array().notNull(),
    encoded: text('encoded').notNull(),
    note: text('note'),
    updatedBy: uuid('updated_by').references(() => users.id, { onDelete: 'set null' }),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .notNull()
      .defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.gameId, t.playDate, t.difficulty] })],
);

export const schema = {
  users,
  sessions,
  plays,
  streaks,
  puzzlePool,
  dailyIndex,
  glyphDailyOverrides,
  authSession,
  authAccount,
  authVerification,
  authLoginAttempts,
  adminAudit,
  emailEvents,
  contactSubmissions,
  contactNotifyEmails,
  analyticsVisitors,
  analyticsDevices,
  analyticsEvents,
  analyticsPlayPaths,
  analyticsDailyRollups,
  analyticsBotRejects,
  analyticsAlertState,
  leaderboardProfiles,
  leaderboardDaily,
  leaderboardStreaks,
  leaderboardCatalogue,
  leaderboardCatalogueStats,
  leaderboardBattleDaily,
  leaderboardBattleSeason,
  battleResults,
  battleDailyStats,
  summitDailyOverrides,
  summitPoolDrafts,
  userBadges,
  friendships,
  ...betterAuthSchema,
};

export type User = typeof users.$inferSelect;
export type Session = typeof sessions.$inferSelect;
export type Play = typeof plays.$inferSelect;
export type Streak = typeof streaks.$inferSelect;
