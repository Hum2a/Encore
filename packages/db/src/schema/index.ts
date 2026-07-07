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
  uuid,
} from 'drizzle-orm/pg-core';

export const difficultyEnum = pgEnum('difficulty', ['easy', 'medium', 'hard']);
export const playModeEnum = pgEnum('play_mode', ['daily', 'practice', 'archive']);
export const playStatusEnum = pgEnum('play_status', ['started', 'completed', 'failed']);

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: text('email').unique(),
  name: text('name'),
  emailVerified: boolean('email_verified').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' }).notNull().defaultNow(),
});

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

/** Better Auth–compatible verification tokens (passwordless). */
export const authTokens = pgTable(
  'auth_tokens',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    email: text('email').notNull(),
    tokenHash: text('token_hash').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'string' }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .notNull()
      .defaultNow(),
  },
  (t) => [index('auth_tokens_email_idx').on(t.email)],
);

export const schema = {
  users,
  sessions,
  plays,
  streaks,
  puzzlePool,
  dailyIndex,
  authTokens,
};

export type User = typeof users.$inferSelect;
export type Session = typeof sessions.$inferSelect;
export type Play = typeof plays.$inferSelect;
export type Streak = typeof streaks.$inferSelect;
