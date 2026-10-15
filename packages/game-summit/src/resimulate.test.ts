import { getAi } from '@encore/battle-engine';
import { BattleRuntime } from '@encore/battle-engine/runtime';
import { dailySeed, makeRng } from '@encore/engine-core';
import { describe, expect, it } from 'vitest';
import { playSetup } from './gauntlet.js';
import { toJournal } from './journal.js';
import { resimulateJournal, storedResultProblem, verifyStoredBattle } from './resimulate.js';
import { resultFromState } from './score.js';
import { createSummitModule } from './summit-module.js';
import type { SummitPlayState } from './types.js';

const engine = (setup: ConstructorParameters<typeof BattleRuntime>[0]) => new BattleRuntime(setup);

/** Play a whole attempt with the competent bot, through the reducer (as a player would). */
function play(gameId: string, date: string): SummitPlayState {
  const mod = createSummitModule(gameId);
  const { puzzle } = mod.generate({
    seed: dailySeed(gameId, date, 'medium'),
    difficulty: 'medium',
    date,
  });
  const rng = makeRng(`resim:${gameId}:${date}`);
  const bot = getAi('heuristic');
  let state = mod.applyMove(mod.init(puzzle), { type: 'start' }).state;
  while (state.phase !== 'over') {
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
    if (state.phase === 'lead') state = mod.applyMove(state, { type: 'start' }).state;
  }
  return state;
}

describe('resimulateJournal', () => {
  it('reaches the same result and hashes for a real battle', () => {
    const state = play('summit', '2026-11-02');
    const check = resimulateJournal(toJournal(state), 'summit', engine);
    expect(check.ok, check.ok ? '' : check.note).toBe(true);
    if (!check.ok) return;
    expect(check.result).toEqual(resultFromState(state));
    expect(storedResultProblem(check.result, check.result)).toBeNull();
  });

  it('reports the first tampered hash and a stored result that disagrees', () => {
    const state = play('summit', '2026-11-03');
    const journal = toJournal(state);
    const tampered = { ...journal, hashes: journal.hashes.map((h, i) => (i === 2 ? h + 1 : h)) };
    expect(resimulateJournal(tampered, 'summit', engine)).toEqual({
      ok: false,
      note: 'action 3 hash differs',
    });
    const result = resultFromState(state)!;
    expect(storedResultProblem({ ...result, turns: result.turns + 4 }, result)).toMatch(/turns=/);
  });

  it('replays a gauntlet battle by battle with carry-over', { timeout: 120_000 }, () => {
    const state = play('summit-gauntlet', '2026-12-05');
    const journal = toJournal(state);
    const check = resimulateJournal(journal, 'summit-gauntlet', engine);
    expect(check.ok, check.ok ? '' : check.note).toBe(true);
    if (check.ok) expect(check.result).toEqual(resultFromState(state));
    if (journal.cleared?.length) {
      const [first, ...rest] = journal.cleared;
      const broken = {
        ...journal,
        cleared: [{ ...first!, hashes: first!.hashes.map((h) => h + 1) }, ...rest],
      };
      const bad = resimulateJournal(broken, 'summit-gauntlet', engine);
      expect(bad).toEqual({ ok: false, note: 'battle 1: action 1 hash differs' });
    }
  });

  it('gives a stored row a verdict', () => {
    const state = play('summit', '2026-11-04');
    const r = resultFromState(state)!;
    const row = {
      game_id: 'summit',
      journal: toJournal(state),
      outcome: r.outcome,
      mons_left: r.left,
      hp_permille: r.hpPermille,
      turns: r.turns,
      red_kos: r.redKos,
    };
    expect(verifyStoredBattle(row, engine)).toEqual({ status: 'ok', note: null });
    expect(verifyStoredBattle({ ...row, red_kos: r.redKos === 6 ? 5 : 6 }, engine).status).toBe(
      'mismatch',
    );
    const broken = () => {
      throw new Error('worker exploded');
    };
    expect(verifyStoredBattle(row, broken).status).toBe('error');
  });
});
