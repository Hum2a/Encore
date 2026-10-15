import type { PGlite } from '@electric-sql/pglite';
import { getAi } from '@encore/battle-engine';
import { BattleRuntime } from '@encore/battle-engine/runtime';
import { asEncoreApp, bootTestDatabase } from '@encore/db/testing';
import { dailySeed, makeRng } from '@encore/engine-core';
import {
  battlePayload,
  createSummitModule,
  playSetup,
  type SummitPlayState,
} from '@encore/game-summit';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { QueryFn } from '../db/client.js';
import { publishBattleResult } from './summit-battles.js';
import { loadVerifyEngine, verifyWith } from './summit-verify.js';

const DATE = '2026-11-02';
const USER = '11111111-1111-4111-8111-111111111111';
const SESSION = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const PLAY = 'eeeeeeee-eeee-4eee-8eee-000000000001';
const engine = (setup: ConstructorParameters<typeof BattleRuntime>[0]) => new BattleRuntime(setup);

/** The day's official battle, played to the end by the competent bot. */
function playOfficial(): SummitPlayState {
  const mod = createSummitModule('summit');
  const { puzzle } = mod.generate({
    seed: dailySeed('summit', DATE, 'medium'),
    difficulty: 'medium',
    date: DATE,
  });
  const rng = makeRng('verify-api');
  const bot = getAi('heuristic');
  let state = mod.applyMove(mod.init(puzzle), { type: 'start' }).state;
  const runtime = new BattleRuntime(playSetup(state));
  try {
    let snapshot = runtime.initial().state;
    while (snapshot.outcome === 'playing') {
      const step = runtime.choose(bot(runtime.aiContext('p1', rng)));
      snapshot = step.state;
      state = mod.applyMove(state, { type: 'turn', record: step.record! }).state;
    }
  } finally {
    runtime.destroy();
  }
  return state;
}

let client: PGlite;
const query =
  (c: PGlite): QueryFn =>
  async (text, params) => ({
    rows: (await c.query(text, params as unknown[])).rows as Record<string, unknown>[],
  });

beforeEach(async () => {
  client = await bootTestDatabase();
  await client.exec(`
    INSERT INTO users (id, email, name, role) VALUES ('${USER}', 'ash@example.com', '', 'user');
    INSERT INTO sessions (id, user_id) VALUES ('${SESSION}', '${USER}');
    INSERT INTO leaderboard_profiles (user_id, display_name, opt_in) VALUES ('${USER}', 'Ash', true);
    INSERT INTO plays (id, session_id, user_id, game_id, mode, difficulty, seed, status, date)
    VALUES ('${PLAY}', '${SESSION}', '${USER}', 'summit', 'daily', 'medium', 's', 'started', '${DATE}');
  `);
  const state = playOfficial();
  await asEncoreApp(client, SESSION, USER, () =>
    publishBattleResult(query(client), {
      play: {
        id: PLAY,
        session_id: SESSION,
        game_id: 'summit',
        mode: 'daily',
        date: DATE,
        difficulty: 'medium',
      },
      userId: USER,
      status: state.outcome === 'won' ? 'completed' : 'failed',
      battle: battlePayload(state)!,
      elapsedMs: 60_000,
      now: new Date(`${DATE}T18:00:00Z`),
    }),
  );
}, 120_000);

afterEach(async () => {
  await client.close();
});

const verdict = async () =>
  (
    await client.query<{ verify_status: string; verify_note: string | null }>(
      `SELECT verify_status, verify_note FROM battle_results WHERE play_id = '${PLAY}'`,
    )
  ).rows[0]!;

describe('server verification (D10)', () => {
  it('re-simulates a ranked closed-day battle and stores ok', async () => {
    const summary = await verifyWith(query(client), engine, { before: '2026-11-03', limit: 10 });
    expect(summary).toMatchObject({ checked: 1, passed: 1, mismatch: 0, error: 0 });
    expect(await verdict()).toEqual({ verify_status: 'ok', verify_note: null });
    // Checked rows are not re-checked, and today's battles are never checked.
    expect(
      (await verifyWith(query(client), engine, { before: '2026-11-03', limit: 10 })).checked,
    ).toBe(0);
  });

  it('flags a stored result the engine does not reproduce, without hiding it', async () => {
    await client.query(`UPDATE battle_results SET turns = turns + 3 WHERE play_id = '${PLAY}'`);
    const summary = await verifyWith(query(client), engine, { before: '2026-11-03', limit: 10 });
    expect(summary).toMatchObject({ checked: 1, mismatch: 1 });
    const row = await verdict();
    expect(row.verify_status).toBe('mismatch');
    expect(row.verify_note).toMatch(/turns=/);
    const board = await client.query<{ hidden: boolean }>(
      `SELECT hidden FROM leaderboard_battle_daily WHERE play_id = '${PLAY}'`,
    );
    expect(board.rows[0]!.hidden).toBe(false);
  });

  it('skips days that have not closed, and reports a missing engine as unavailable', async () => {
    expect((await verifyWith(query(client), engine, { before: DATE, limit: 10 })).checked).toBe(0);
    expect(await loadVerifyEngine('./does-not-exist.mjs')).toBeNull();
  });
});
