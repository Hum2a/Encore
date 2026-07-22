import { z } from 'zod';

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

export const signInEmailSchema = z.object({
  email: z.string().email(),
});
export type SignInEmail = z.infer<typeof signInEmailSchema>;

export const verifyEmailSchema = z.object({
  email: z.string().email(),
  token: z.string().min(1),
});
export type VerifyEmail = z.infer<typeof verifyEmailSchema>;

export const authSessionSchema = z.object({
  userId: z.string().uuid(),
  email: z.string().email(),
});
export type AuthSession = z.infer<typeof authSessionSchema>;

export const claimResponseSchema = z.object({
  userId: z.string().uuid(),
  migratedPlays: z.number().int().nonnegative(),
  migratedStreaks: z.number().int().nonnegative(),
});
export type ClaimResponse = z.infer<typeof claimResponseSchema>;
