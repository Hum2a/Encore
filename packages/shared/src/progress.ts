import { z } from 'zod';

/** Coerce floats from timers / JSON into non-negative ints. */
const nonNegInt = z
  .number()
  .nonnegative()
  .transform((n) => Math.round(n));

export const catalogueCompletionSchema = z.object({
  completedAt: z.string().min(1),
  bestTimeMs: nonNegInt,
  /** Summit trials: best Battle Score on a win (optional for grid catalogues). */
  bestBattleScore: nonNegInt.optional(),
});
export type CatalogueCompletion = z.infer<typeof catalogueCompletionSchema>;

export const catalogueBonusEntrySchema = z.object({
  token: z.string().min(1),
  difficulty: z.enum(['easy', 'medium', 'hard']),
  createdAt: z.string().min(1),
});
export type CatalogueBonusEntry = z.infer<typeof catalogueBonusEntrySchema>;

export const catalogueProgressSchema = z.object({
  completed: z.record(catalogueCompletionSchema),
  bonus: z.array(catalogueBonusEntrySchema),
});
export type CatalogueProgress = z.infer<typeof catalogueProgressSchema>;

export function emptyCatalogueProgress(): CatalogueProgress {
  return { completed: {}, bonus: [] };
}

/** Union completions (best time + earlier completedAt) and bonus tokens. */
export function mergeCatalogueProgress(
  a: CatalogueProgress,
  b: CatalogueProgress,
): CatalogueProgress {
  const completed = { ...a.completed };
  for (const [token, entry] of Object.entries(b.completed)) {
    const prev = completed[token];
    if (!prev) completed[token] = entry;
    else {
      completed[token] = {
        completedAt: prev.completedAt < entry.completedAt ? prev.completedAt : entry.completedAt,
        bestTimeMs: Math.min(prev.bestTimeMs, entry.bestTimeMs),
        ...(prev.bestBattleScore !== undefined || entry.bestBattleScore !== undefined
          ? {
              bestBattleScore: Math.max(
                prev.bestBattleScore ?? 0,
                entry.bestBattleScore ?? 0,
              ),
            }
          : {}),
      };
    }
  }
  const bonus = [...a.bonus];
  for (const entry of b.bonus) {
    if (!bonus.some((x) => x.token === entry.token)) bonus.push(entry);
  }
  return { completed, bonus };
}

export const playStatePayloadSchema = z.object({
  puzzle: z.unknown(),
  playState: z.unknown(),
  difficulty: z.string().min(1),
  elapsedMs: nonNegInt,
  /** UTC day for daily/archive saves; kept so another device can restore a dated save. */
  date: z.string().date().optional(),
  seed: z.string().min(1).max(256).optional(),
});
export type PlayStatePayload = z.infer<typeof playStatePayloadSchema>;

export const playStateRecordSchema = z.object({
  storageKey: z.string().min(1).max(256),
  payload: playStatePayloadSchema,
  progressScore: nonNegInt,
  updatedAt: z.string().datetime().optional(),
});
export type PlayStateRecord = z.infer<typeof playStateRecordSchema>;

/** Higher score wins; tie → newer updatedAt (ISO). Missing dates lose ties. */
export function pickPlayStateWinner(
  a: { progressScore: number; updatedAt?: string | null; payload: unknown },
  b: { progressScore: number; updatedAt?: string | null; payload: unknown },
): 'a' | 'b' {
  if (b.progressScore > a.progressScore) return 'b';
  if (a.progressScore > b.progressScore) return 'a';
  const aT = a.updatedAt ? Date.parse(a.updatedAt) : 0;
  const bT = b.updatedAt ? Date.parse(b.updatedAt) : 0;
  return bT > aT ? 'b' : 'a';
}

export const catalogueProgressEntrySchema = z.object({
  gameId: z.string().min(1).max(64),
  catalogVersion: z.string().min(1).max(64),
  progress: catalogueProgressSchema,
});

export const progressSyncRequestSchema = z.object({
  catalogue: z.array(catalogueProgressEntrySchema).max(20).default([]),
  playStates: z.array(playStateRecordSchema).max(200).default([]),
});
export type ProgressSyncRequest = z.infer<typeof progressSyncRequestSchema>;

export const progressSnapshotSchema = z.object({
  catalogue: z.array(
    catalogueProgressEntrySchema.extend({
      updatedAt: z.string().datetime(),
    }),
  ),
  playStates: z.array(
    playStateRecordSchema.extend({
      updatedAt: z.string().datetime(),
    }),
  ),
});
export type ProgressSnapshot = z.infer<typeof progressSnapshotSchema>;

/** Max JSON payload size for a single play-state (~256 KiB). */
export const PLAY_STATE_MAX_BYTES = 256 * 1024;
