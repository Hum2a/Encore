import type { Pool } from '@neondatabase/serverless';
import { withRls } from '../db/client.js';

/** Summit challenge game ids (`summit`, `summit-<name>`); kept local so the API needs no Summit package. */
export function isSummitChallengeId(gameId: string): boolean {
  return /^summit(-[a-z0-9]+)*$/.test(gameId);
}

export interface PuzzlePayload {
  gameId: string;
  difficulty: string;
  encodedPuzzle: string;
  generatorVersion: number;
  seed: string | null;
  source: 'pool' | 'daily_index';
  date?: string;
}

export async function fetchDailyPuzzle(
  pool: Pool,
  sessionId: string,
  userId: string | null,
  gameId: string,
  date: string,
  difficulty: string,
): Promise<PuzzlePayload | null> {
  return withRls(pool, sessionId, userId, async (q) => {
    const { rows } = await q(
      `SELECT p.encoded_puzzle, p.generator_version, d.seed
       FROM daily_index d
       JOIN puzzle_pool p ON p.id = d.pool_id
       WHERE d.game_id = $1 AND d.date = $2 AND d.difficulty = $3
       LIMIT 1`,
      [gameId, date, difficulty],
    );
    const row = rows[0] as
      { encoded_puzzle: string; generator_version: number; seed: string | null } | undefined;
    if (!row) return null;
    return {
      gameId,
      difficulty,
      encodedPuzzle: row.encoded_puzzle,
      generatorVersion: Number(row.generator_version),
      seed: row.seed,
      source: 'daily_index' as const,
      date,
    };
  });
}

/** Stable pick from pool using a practice token hash offset. */
export async function fetchPracticePuzzle(
  pool: Pool,
  sessionId: string,
  userId: string | null,
  gameId: string,
  difficulty: string,
  token: string,
): Promise<PuzzlePayload | null> {
  return withRls(pool, sessionId, userId, async (q) => {
    const { rows: countRows } = await q(
      `SELECT COUNT(*)::text AS n FROM puzzle_pool WHERE game_id = $1 AND difficulty = $2`,
      [gameId, difficulty],
    );
    const n = Number((countRows[0] as { n: string } | undefined)?.n ?? 0);
    if (!n) return null;
    let hash = 0;
    for (let i = 0; i < token.length; i++) hash = (hash * 31 + token.charCodeAt(i)) >>> 0;
    const offset = hash % n;
    const { rows } = await q(
      `SELECT encoded_puzzle, generator_version
       FROM puzzle_pool
       WHERE game_id = $1 AND difficulty = $2
       ORDER BY id
       OFFSET $3 LIMIT 1`,
      [gameId, difficulty, offset],
    );
    const row = rows[0] as { encoded_puzzle: string; generator_version: number } | undefined;
    if (!row) return null;
    return {
      gameId,
      difficulty,
      encodedPuzzle: row.encoded_puzzle,
      generatorVersion: Number(row.generator_version),
      seed: token,
      source: 'pool' as const,
    };
  });
}
