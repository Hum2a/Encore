import type { Pool } from '@neondatabase/serverless';
import { dailySeed } from '@encore/engine-core';
import {
  GLYPH_MODULES,
  isGlyphGameId,
  presetForGameId,
  validateGlyphOverride,
} from '@encore/game-glyph';
import { withAdminDb, withRls } from '../db/client.js';
import { writeAudit } from './admin.js';

/** Soft cap for player-facing theme eyebrows (staff note field). */
export const GLYPH_THEME_NOTE_MAX = 120;

export function clipGlyphThemeNote(note: string | null | undefined): string | null {
  if (typeof note !== 'string') return null;
  const trimmed = note.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, GLYPH_THEME_NOTE_MAX);
}

export interface GlyphOverridePayload {
  gameId: string;
  difficulty: string;
  encodedPuzzle: string;
  generatorVersion: number;
  seed: string | null;
  source: 'glyph_override';
  date: string;
  /** Staff theme note when set - light player eyebrow. */
  note: string | null;
}

export async function fetchGlyphOverride(
  pool: Pool,
  sessionId: string,
  userId: string | null,
  gameId: string,
  date: string,
  difficulty: string,
): Promise<GlyphOverridePayload | null> {
  if (!isGlyphGameId(gameId)) return null;
  return withRls(pool, sessionId, userId, async (q) => {
    const { rows } = await q(
      `SELECT encoded, note
       FROM glyph_daily_overrides
       WHERE game_id = $1 AND play_date = $2 AND difficulty = $3
       LIMIT 1`,
      [gameId, date, difficulty],
    );
    const row = rows[0] as { encoded: string; note: string | null } | undefined;
    if (!row) return null;
    const mod = GLYPH_MODULES[gameId as keyof typeof GLYPH_MODULES];
    return {
      gameId,
      difficulty,
      encodedPuzzle: row.encoded,
      generatorVersion: mod.generatorVersion,
      seed: dailySeed(gameId, date, difficulty),
      source: 'glyph_override' as const,
      date,
      note: clipGlyphThemeNote(row.note),
    };
  });
}

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function addUtcDays(iso: string, delta: number): string {
  const d = new Date(`${iso}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return isoDate(d);
}

export async function listGlyphCalendar(
  pool: Pool,
  gameId: string,
  difficulty: string,
  from: string,
  to: string,
) {
  if (!isGlyphGameId(gameId)) throw new Error('Unknown Glyph game');
  const mod = GLYPH_MODULES[gameId as keyof typeof GLYPH_MODULES];
  const days: Array<{
    date: string;
    seed: string;
    answers: string[];
    encoded: string;
    override: {
      answers: string[];
      encoded: string;
      note: string | null;
      updatedAt: string;
      updatedBy: string | null;
    } | null;
  }> = [];

  const overrides = await withAdminDb(pool, async (q) => {
    const { rows } = await q(
      `SELECT play_date::text AS play_date, answers, encoded, note, updated_at, updated_by::text AS updated_by
       FROM glyph_daily_overrides
       WHERE game_id = $1 AND difficulty = $2 AND play_date >= $3 AND play_date <= $4
       ORDER BY play_date`,
      [gameId, difficulty, from, to],
    );
    return new Map(
      rows.map((r) => [
        String(r.play_date),
        {
          answers: r.answers as string[],
          encoded: String(r.encoded),
          note: clipGlyphThemeNote(r.note as string | null),
          updatedAt: String(r.updated_at),
          updatedBy: (r.updated_by as string | null) ?? null,
        },
      ]),
    );
  });

  let cursor = from;
  while (cursor <= to) {
    const seed = dailySeed(gameId, cursor, difficulty);
    const generated = mod.generate({
      seed,
      difficulty: difficulty as 'easy' | 'medium' | 'hard',
      date: cursor,
    });
    days.push({
      date: cursor,
      seed,
      answers: [...generated.puzzle.answers],
      encoded: mod.encode(generated.puzzle),
      override: overrides.get(cursor) ?? null,
    });
    cursor = addUtcDays(cursor, 1);
  }
  return { gameId, difficulty, from, to, days };
}

export async function upsertGlyphOverride(
  pool: Pool,
  actorUserId: string,
  input: {
    gameId: string;
    date: string;
    difficulty: string;
    answers: string[];
    note?: string | null;
    allowValidityOnly?: boolean;
  },
) {
  const checked = validateGlyphOverride(input.gameId, input.answers, {
    allowValidityOnly: Boolean(input.allowValidityOnly),
  });
  if (!checked.ok) {
    const err = new Error(checked.error) as Error & { code: string };
    err.code = checked.code;
    throw err;
  }
  await withAdminDb(pool, async (q) => {
    await q(
      `INSERT INTO glyph_daily_overrides
         (game_id, play_date, difficulty, answers, encoded, note, updated_by, updated_at)
       VALUES ($1, $2, $3, $4::text[], $5, $6, $7::uuid, now())
       ON CONFLICT (game_id, play_date, difficulty) DO UPDATE SET
         answers = EXCLUDED.answers,
         encoded = EXCLUDED.encoded,
         note = EXCLUDED.note,
         updated_by = EXCLUDED.updated_by,
         updated_at = now()`,
      [
        input.gameId,
        input.date,
        input.difficulty,
        checked.answers,
        checked.encoded,
        clipGlyphThemeNote(input.note),
        actorUserId,
      ],
    );
    await writeAudit(q, actorUserId, 'glyph.daily.override', 'glyph_daily', input.gameId, {
      date: input.date,
      difficulty: input.difficulty,
      answers: checked.answers,
      note: clipGlyphThemeNote(input.note),
    });
  });
  return { ok: true as const, encoded: checked.encoded, answers: checked.answers };
}

export async function clearGlyphOverride(
  pool: Pool,
  actorUserId: string,
  gameId: string,
  date: string,
  difficulty: string,
) {
  if (!presetForGameId(gameId)) throw new Error('Unknown Glyph game');
  await withAdminDb(pool, async (q) => {
    await q(
      `DELETE FROM glyph_daily_overrides
       WHERE game_id = $1 AND play_date = $2 AND difficulty = $3`,
      [gameId, date, difficulty],
    );
    await writeAudit(q, actorUserId, 'glyph.daily.clear', 'glyph_daily', gameId, {
      date,
      difficulty,
    });
  });
  return { ok: true as const };
}

export function defaultGlyphCalendarRange(today = isoDate(new Date())): {
  from: string;
  to: string;
} {
  return { from: addUtcDays(today, -7), to: addUtcDays(today, 21) };
}
