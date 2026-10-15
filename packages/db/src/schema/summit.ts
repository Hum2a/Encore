import {
  bigint,
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { users } from './auth.js';
import { plays, sessions } from './index.js';

/** Immutable staff-authored sources, separate from frozen playable content. */
export const summitPoolDrafts = pgTable('summit_pool_drafts', {
  id: uuid('id').primaryKey().defaultRandom(),
  poolId: text('pool_id').notNull(),
  poolVersion: integer('pool_version').notNull(),
  ruleset: text('ruleset').notNull(),
  setCount: integer('set_count').notNull(),
  source: text('source').notNull(),
  note: text('note').notNull().default(''),
  status: text('status').notNull().default('draft'),
  createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' }).notNull().defaultNow(),
  submittedAt: timestamp('submitted_at', { withTimezone: true, mode: 'string' }),
});

/**
 * Every finished Summit battle (all modes): the server-verified result, the
 * score it computed and the journal, so entries can be re-simulated later.
 * Own-row insert/select only (RLS); staff reads use the owner pool.
 */
export const battleResults = pgTable(
  'battle_results',
  {
    playId: uuid('play_id')
      .primaryKey()
      .references(() => plays.id, { onDelete: 'cascade' }),
    sessionId: uuid('session_id')
      .notNull()
      .references(() => sessions.id, { onDelete: 'cascade' }),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    gameId: text('game_id').notNull(),
    challengeVersion: integer('challenge_version').notNull(),
    date: date('date', { mode: 'string' }),
    /** `daily` | `practice` | `archive` (CHECK in SQL). */
    mode: text('mode').notNull(),
    /** The play's difficulty tier (0019; CHECK in SQL). */
    difficulty: text('difficulty').notNull().default('medium'),
    /** `won` | `lost` | `draw` (CHECK in SQL). */
    outcome: text('outcome').notNull(),
    forfeited: boolean('forfeited').notNull().default(false),
    /** The coach was used (0018). */
    coached: boolean('coached').notNull().default(false),
    left: smallint('mons_left').notNull(),
    hpPermille: smallint('hp_permille').notNull(),
    turns: integer('turns').notNull(),
    redKos: smallint('red_kos').notNull(),
    score: integer('score').notNull(),
    scoreV: smallint('score_v').notNull(),
    leadSetId: text('lead_set_id').notNull(),
    teamSetIds: text('team_set_ids').array().notNull(),
    journal: jsonb('journal').notNull(),
    engineVersion: text('engine_version').notNull(),
    /** Server verification verdict (0019): `ok` | `mismatch` | `error`, null until checked. */
    verifyStatus: text('verify_status'),
    verifiedAt: timestamp('verified_at', { withTimezone: true, mode: 'string' }),
    /** Why a check did not pass (first differing action, engine error). */
    verifyNote: text('verify_note'),
    /** Set once `record_battle_daily_stats` has counted this official battle. */
    countedInStats: boolean('counted_in_stats').notNull().default(false),
    completedAt: timestamp('completed_at', { withTimezone: true, mode: 'string' })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index('battle_results_game_date_idx').on(t.gameId, t.date, t.mode),
    index('battle_results_user_idx').on(t.userId, t.gameId),
    index('battle_results_verify_idx').on(t.verifyStatus, t.date),
  ],
);

/**
 * Per-day aggregates for official battles (percentile and Today's chart).
 * No user data. Written only by `record_battle_daily_stats` (SECURITY DEFINER)
 * from the completion transaction; public read.
 */
export const battleDailyStats = pgTable(
  'battle_daily_stats',
  {
    gameId: text('game_id').notNull(),
    date: date('date', { mode: 'string' }).notNull(),
    /** Stats per difficulty tier (0019). */
    difficulty: text('difficulty').notNull().default('medium'),
    plays: integer('plays').notNull().default(0),
    wins: integer('wins').notNull().default(0),
    /** 21 counters: scores 0-49, 50-99, ..., 950-999, 1000. */
    scoreBuckets: jsonb('score_buckets').notNull(),
    /** Lead set id -> official battles. */
    leadHistogram: jsonb('lead_histogram').notNull(),
    /** Lead set id -> official wins (0017). */
    leadWins: jsonb('lead_wins').notNull().default({}),
    /** Sum of final turns, for the average (0017). */
    turnsTotal: bigint('turns_total', { mode: 'number' }).notNull().default(0),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .notNull()
      .defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.gameId, t.date, t.difficulty] })],
);

/**
 * Staff-authored Summit dailies (S11 admin). The play path is SELECT-only
 * (`GET /v1/puzzles/:game`); writes via the owner pool with `admin_audit`.
 * A saved in-progress battle keeps its own puzzle, so an override never
 * replaces a started battle.
 */
export const summitDailyOverrides = pgTable(
  'summit_daily_overrides',
  {
    gameId: text('game_id').notNull(),
    playDate: date('play_date', { mode: 'string' }).notNull(),
    encoded: text('encoded').notNull(),
    note: text('note'),
    updatedBy: uuid('updated_by').references(() => users.id, { onDelete: 'set null' }),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .notNull()
      .defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.gameId, t.playDate] })],
);

/**
 * A signed-in player's Summit badges (S12). Awarded server-side from verified
 * official results; the play path inserts its own rows only (RLS).
 */
export const userBadges = pgTable(
  'user_badges',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    badgeId: text('badge_id').notNull(),
    /** The challenge where it was earned. */
    gameId: text('game_id').notNull(),
    playId: uuid('play_id'),
    earnedAt: timestamp('earned_at', { withTimezone: true, mode: 'string' }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.badgeId] })],
);
