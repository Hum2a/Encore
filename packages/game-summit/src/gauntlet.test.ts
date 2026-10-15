import { dailySeed } from '@encore/engine-core';
import { describe, expect, it } from 'vitest';
import { craftBattle, craftRecord } from './__fixtures__/records.js';
import {
  aliveSlots,
  carryFor,
  currentTrainer,
  gauntletOpponents,
  playSetup,
  stageOf,
  stageSeeds,
} from './gauntlet.js';
import { isPrefix, toJournal, validateJournalShape } from './journal.js';
import { battlePayload } from './platform.js';
import { summitContent } from './registry/content.js';
import { battleScore, boundsCheck, GAUNTLET_SCORE_VERSION, resultFromState } from './score.js';
import { createSummitModule } from './summit-module.js';
import type { SummitPlayState } from './types.js';
import { verifyBattleSubmission } from './verify.js';

const ID = 'summit-gauntlet';
const DATE = '2026-12-05';
const mod = createSummitModule(ID);
const { puzzle } = mod.generate({
  seed: dailySeed(ID, DATE, 'medium'),
  difficulty: 'medium',
  date: DATE,
});
const FOES = [3, 3, 3, 6, 6];
const all = (n: number) => Array.from({ length: n }, (_, i) => i);

function start(state = mod.init(puzzle)): SummitPlayState {
  return mod.applyMove(state, { type: 'start' }).state;
}

/** Win the current battle with one more of the player's six fainting each time. */
function winStage(state: SummitPlayState, stage: number): SummitPlayState {
  const records = craftBattle({
    turn: 6 + stage,
    outcome: 'won',
    rFainted: all(FOES[stage]!),
    pFainted: [0, 1, 2, 3].slice(0, stage),
    pHp: 0.5,
    pp: [10, 9, 8, 7],
  });
  let next = state;
  for (const record of records) {
    const result = mod.applyMove(next, { type: 'turn', record });
    expect(result.valid, result.reason).toBe(true);
    next = result.state;
  }
  return next;
}

describe('gauntlet', () => {
  it('records the shape and fights the Elite Four, then the champion', () => {
    const state = mod.init(puzzle);
    expect(state.gauntlet).toEqual({ battles: 5, foes: 21, revive: 75 });
    expect(state.cleared).toEqual([]);
    const info = gauntletOpponents(summitContent, puzzle)!;
    expect(info.opponents.map((t) => t.id)).toEqual([
      'lorelei',
      'bruno',
      'agatha',
      'lance',
      'blue',
    ]);
    expect(info).toMatchObject({ restore: 50, revive: 75 });
    expect(currentTrainer(state).id).toBe('lorelei');
  });

  it('sets up the first battle on the puzzle seeds with PP reporting', () => {
    const setup = playSetup(start());
    expect(setup.p2.name).toBe('Lorelei');
    expect(setup.reportPp).toBe(true);
    expect(setup.p1.carry).toBeUndefined();
    expect(setup.seed).toEqual([...puzzle.battleSeed]);
    expect(setup.p2.ai.seed).toBe(puzzle.aiSeed);
  });

  it('files a won battle and opens the next with carried HP and PP', () => {
    const after = winStage(start(), 0);
    expect(after.phase).toBe('lead');
    expect(after.outcome).toBeNull();
    expect(stageOf(after)).toBe(1);
    expect(after.turns).toEqual([]);
    expect(mod.isSolved(after)).toBe(false);

    const setup = playSetup(after);
    expect(setup.p2.name).toBe('Bruno');
    expect(setup.seed).toEqual(stageSeeds(puzzle, 1).battleSeed);
    expect(setup.seed).not.toEqual([...puzzle.battleSeed]);
    // 150/300 HP plus half of max HP back (capped at max), PP as the last record left it.
    expect(setup.p1.carry![0]).toEqual({ hp: 300, pp: [10, 9, 8, 7] });
    expect(carryFor(after, { restore: 0, revive: 0 })![0]!.hp).toBe(150);
    expect(carryFor(after, { restore: 20, revive: 0 })![0]!.hp).toBe(210);
  });

  it('revives fainted Pokémon between battles, and blocks the coach after the first battle', () => {
    let state = winStage(start(), 0);
    state = winStage(start(state), 1);
    // revive 75: the Pokémon that fainted comes back with three quarters of its HP.
    expect(aliveSlots(state)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(playSetup(state).p1.carry![0]!.hp).toBe(225);
    expect(mod.applyMove(state, { type: 'lead', idx: 0 }).valid).toBe(true);
    expect(mod.applyMove(state, { type: 'coach' }).valid).toBe(false);
    // Without revives (a gauntlet with revive 0) a fainted Pokémon cannot lead.
    state = { ...state, gauntlet: { battles: 5, foes: 21 } };
    expect(aliveSlots(state)).toEqual([1, 2, 3, 4, 5]);
    expect(state.lead).toBe(1);
    expect(mod.applyMove(state, { type: 'lead', idx: 0 })).toMatchObject({
      valid: false,
      reason: 'fainted-lead',
    });
    expect(mod.applyMove(state, { type: 'lead', idx: 4 }).valid).toBe(true);
    expect(carryFor(state, { restore: 50, revive: 0 })![0]!.hp).toBe(0);
  });

  it('ends only after the champion, scoring every battle (score v2)', () => {
    let state = start();
    for (let stage = 0; stage < 5; stage++) {
      state = winStage(stage === 0 ? state : start(state), stage);
    }
    expect(state.phase).toBe('over');
    expect(state.outcome).toBe('won');
    expect(state.cleared).toHaveLength(4);
    const result = resultFromState(state)!;
    expect(result).toMatchObject({
      outcome: 'won',
      redKos: 21,
      turns: 6 + 7 + 8 + 9 + 10,
      journalLength: 40,
      gauntlet: { battles: 5, foes: 21, cleared: 4 },
    });
    expect(boundsCheck(result)).toEqual({ ok: true });
    const score = battleScore(result);
    expect(score.scoreV).toBe(GAUNTLET_SCORE_VERSION);
    expect(score.breakdown.win).toBe(500);
    expect(score.breakdown.pace).toBe(30); // 40 turns against a par of 6 per battle

    const journal = toJournal(state);
    expect(journal.cleared).toHaveLength(4);
    expect(validateJournalShape(journal).ok).toBe(true);
    const verified = verifyBattleSubmission({
      gameId: ID,
      mode: 'daily',
      date: DATE,
      submission: battlePayload(state)!,
    });
    expect(verified.ok, verified.ok ? '' : verified.error).toBe(true);
    if (verified.ok) expect(verified.battle.scoreV).toBe(2);
  });

  it('scores a loss partway by the share of trainer Pokémon knocked out', () => {
    let state = winStage(start(), 0);
    state = start(state);
    for (const record of craftBattle({
      turn: 9,
      outcome: 'lost',
      rFainted: [0, 1],
      pFainted: all(6),
    })) {
      state = mod.applyMove(state, { type: 'turn', record }).state;
    }
    expect(state.outcome).toBe('lost');
    const result = resultFromState(state)!;
    expect(result.redKos).toBe(5);
    expect(battleScore(result).breakdown.kos).toBe(Math.round((450 * 5) / 21));
    const verified = verifyBattleSubmission({
      gameId: ID,
      mode: 'daily',
      date: DATE,
      submission: battlePayload(state)!,
    });
    expect(verified.ok).toBe(true);
  });

  it('rejects journals that claim a win without every battle', () => {
    let state = start();
    for (let stage = 0; stage < 5; stage++)
      state = winStage(stage === 0 ? state : start(state), stage);
    const payload = battlePayload(state)!;
    const journal = toJournal(state);
    const short = { ...payload, journal: { ...journal, cleared: journal.cleared!.slice(1) } };
    const result = verifyBattleSubmission({
      gameId: ID,
      mode: 'daily',
      date: DATE,
      submission: short,
    });
    expect(result.ok).toBe(false);
    // A single-battle challenge never has cleared battles.
    expect(validateJournalShape({ ...journal, cleared: [] }).ok).toBe(false);
  });

  it('treats an unfinished battle as a prefix of the same run once it is won', () => {
    const midway = mod.applyMove(start(), {
      type: 'turn',
      record: craftRecord({ turn: 1 }),
    }).state;
    const later = winStage(start(), 0);
    expect(isPrefix(toJournal(midway), toJournal(later))).toBe(true);
    expect(isPrefix(toJournal(later), toJournal(midway))).toBe(false);
  });
});
