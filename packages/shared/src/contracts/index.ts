import { z } from 'zod';
import { roleSchema } from '../roles.js';

export const difficultySchema = z.enum(['easy', 'medium', 'hard']);
export type Difficulty = z.infer<typeof difficultySchema>;

export const healthResponseSchema = z.object({
  ok: z.literal(true),
});
export type HealthResponse = z.infer<typeof healthResponseSchema>;

export const sessionResponseSchema = z.object({
  sessionId: z.string().uuid(),
  createdAt: z.string().datetime(),
  accountsEnabled: z.boolean(),
});
export type SessionResponse = z.infer<typeof sessionResponseSchema>;

export const playModeSchema = z.enum(['daily', 'practice', 'archive']);
export type PlayMode = z.infer<typeof playModeSchema>;

export const playStatusSchema = z.enum(['started', 'completed', 'failed']);
export type PlayStatus = z.infer<typeof playStatusSchema>;

export const startPlayRequestSchema = z.object({
  gameId: z.string().min(1),
  mode: playModeSchema,
  difficulty: difficultySchema,
  date: z.string().date().optional(),
  seed: z.string().min(1).optional(),
});
export type StartPlayRequest = z.infer<typeof startPlayRequestSchema>;

export const completePlayRequestSchema = z.object({
  playId: z.string().uuid(),
  status: z.enum(['completed', 'failed']),
  elapsedMs: z.number().int().nonnegative(),
  moves: z.number().int().nonnegative().optional(),
  hintsUsed: z.number().int().nonnegative().optional(),
});
export type CompletePlayRequest = z.infer<typeof completePlayRequestSchema>;

export const startPlayBodySchema = startPlayRequestSchema.extend({
  action: z.literal('start'),
});
export type StartPlayBody = z.infer<typeof startPlayBodySchema>;

export const completePlayBodySchema = completePlayRequestSchema.extend({
  action: z.literal('complete'),
});
export type CompletePlayBody = z.infer<typeof completePlayBodySchema>;

export const failPlayBodySchema = z.object({
  action: z.literal('fail'),
  playId: z.string().uuid(),
  elapsedMs: z.number().int().nonnegative().optional(),
});
export type FailPlayBody = z.infer<typeof failPlayBodySchema>;

export const playRequestSchema = z.discriminatedUnion('action', [
  startPlayBodySchema,
  completePlayBodySchema,
  failPlayBodySchema,
]);
export type PlayRequest = z.infer<typeof playRequestSchema>;

export const playRecordSchema = z.object({
  id: z.string().uuid(),
  sessionId: z.string().uuid(),
  gameId: z.string().min(1),
  mode: playModeSchema,
  difficulty: difficultySchema,
  status: playStatusSchema,
  date: z.string().date().optional(),
  seed: z.string().min(1),
  elapsedMs: z.number().int().nonnegative().nullable(),
  createdAt: z.string().datetime(),
  completedAt: z.string().datetime().nullable(),
});
export type PlayRecord = z.infer<typeof playRecordSchema>;

export const playResponseSchema = z.object({
  play: playRecordSchema,
});
export type PlayResponse = z.infer<typeof playResponseSchema>;

export const statsResponseSchema = z.object({
  gameId: z.string().min(1),
  plays: z.number().int().nonnegative(),
  wins: z.number().int().nonnegative(),
  winRate: z.number().min(0).max(1),
  bestTimeMs: z.number().int().nonnegative().nullable(),
  currentStreak: z.number().int().nonnegative(),
  maxStreak: z.number().int().nonnegative(),
  guessHistogram: z.array(z.number().int().nonnegative()).optional(),
});
export type StatsResponse = z.infer<typeof statsResponseSchema>;

export const archiveEntrySchema = z.object({
  date: z.string().date(),
  difficulty: difficultySchema,
  completed: z.boolean(),
  elapsedMs: z.number().int().nonnegative().nullable(),
});
export type ArchiveEntry = z.infer<typeof archiveEntrySchema>;

export const archiveResponseSchema = z.object({
  gameId: z.string().min(1),
  entries: z.array(archiveEntrySchema),
});
export type ArchiveResponse = z.infer<typeof archiveResponseSchema>;

export const shareResponseSchema = z.object({
  playId: z.string().uuid(),
  gameId: z.string().min(1),
  mode: playModeSchema,
  difficulty: difficultySchema,
  date: z.string().date().optional(),
  seed: z.string().min(1),
  elapsedMs: z.number().int().nonnegative().nullable(),
  gridEmoji: z.string().optional(),
  shareUrl: z.string().url(),
});
export type ShareResponse = z.infer<typeof shareResponseSchema>;

export const apiErrorSchema = z.object({
  error: z.string(),
  code: z.string().optional(),
  details: z.unknown().optional(),
});
export type ApiError = z.infer<typeof apiErrorSchema>;

/** Better Auth session user (Encore `/v1/auth/me` and client). */
export const authUserSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  emailVerified: z.boolean(),
  name: z.string(),
  role: roleSchema,
});
export type AuthUser = z.infer<typeof authUserSchema>;

export const claimResponseSchema = z.object({
  userId: z.string().uuid(),
  migratedPlays: z.number().int().nonnegative(),
  migratedStreaks: z.number().int().nonnegative(),
});
export type ClaimResponse = z.infer<typeof claimResponseSchema>;

/** Client → `POST /v1/analytics/ingest` event envelope. */
export const analyticsClientEventSchema = z.object({
  clientEventId: z.string().uuid(),
  name: z.string().min(1).max(64),
  ts: z.string().datetime(),
  path: z.string().max(2048).optional(),
  referrer: z.string().max(2048).optional(),
  utmSource: z.string().max(256).optional(),
  utmMedium: z.string().max(256).optional(),
  utmCampaign: z.string().max(256).optional(),
  utmContent: z.string().max(256).optional(),
  utmTerm: z.string().max(256).optional(),
  via: z.string().max(256).optional(),
  deviceClass: z.string().max(64).optional(),
  language: z.string().max(32).optional(),
  screen: z.string().max(32).optional(),
  props: z.record(z.unknown()).optional(),
  /** Base64 gzip play-path blob (optional; playId in props). */
  pathBlobBase64: z.string().max(500_000).optional(),
  playId: z.string().uuid().optional(),
  moveCount: z.number().int().nonnegative().optional(),
});
export type AnalyticsClientEvent = z.infer<typeof analyticsClientEventSchema>;

export const analyticsIngestRequestSchema = z.object({
  visitorId: z.string().uuid().optional(),
  events: z.array(analyticsClientEventSchema).min(1).max(100),
});
export type AnalyticsIngestRequest = z.infer<typeof analyticsIngestRequestSchema>;

export const analyticsIngestResponseSchema = z.object({
  ok: z.literal(true),
  visitorId: z.string().uuid(),
  accepted: z.number().int().nonnegative(),
  duplicates: z.number().int().nonnegative(),
  rejected: z.number().int().nonnegative(),
  isNewVisitor: z.boolean(),
});
export type AnalyticsIngestResponse = z.infer<typeof analyticsIngestResponseSchema>;

/** Leaderboard boards */
export const leaderboardBoardSchema = z.enum([
  'daily',
  'streak',
  'week',
  'alltime',
  'catalogue',
  'catalogue_stats',
]);
export type LeaderboardBoard = z.infer<typeof leaderboardBoardSchema>;
export const leaderboardScopeSchema = z.enum(['global', 'friends']);
export type LeaderboardScope = z.infer<typeof leaderboardScopeSchema>;

export const leaderboardEntrySchema = z.object({
  rank: z.number().int().positive(),
  userId: z.string().uuid(),
  displayName: z.string(),
  elapsedMs: z.number().int().nonnegative().optional(),
  hintsUsed: z.number().int().nonnegative().optional(),
  currentStreak: z.number().int().nonnegative().optional(),
  maxStreak: z.number().int().nonnegative().optional(),
  clears: z.number().int().nonnegative().optional(),
  bestTimeMs: z.number().int().nonnegative().nullable().optional(),
  /** Sum of per-puzzle best times (catalogue_stats). */
  bestTimeSumMs: z.number().int().nonnegative().optional(),
  isSelf: z.boolean().optional(),
});
export type LeaderboardEntry = z.infer<typeof leaderboardEntrySchema>;

export const leaderboardResponseSchema = z.object({
  board: leaderboardBoardSchema,
  scope: leaderboardScopeSchema,
  gameId: z.string(),
  difficulty: difficultySchema,
  date: z.string().date(),
  catalogVersion: z.string().optional(),
  token: z.string().optional(),
  entries: z.array(leaderboardEntrySchema),
  viewerRank: z.number().int().positive().nullable(),
});
export type LeaderboardResponse = z.infer<typeof leaderboardResponseSchema>;

export const leaderboardProfileSchema = z.object({
  userId: z.string().uuid(),
  displayName: z.string(),
  optIn: z.boolean(),
  optedAt: z.string().nullable(),
  hidden: z.boolean().optional(),
});
export type LeaderboardProfile = z.infer<typeof leaderboardProfileSchema>;
