import { describe, expect, it } from 'vitest';
import { craftBattle } from './__fixtures__/records.js';
import {
  battleScore,
  boundsCheck,
  resultFromState,
  SCORE_VERSION,
  type BattleResult,
} from './score.js';
import { summitGameModule } from './summit-module.js';
import type { SummitMove } from './types.js';

const win = (left: number, hpPermille: number, turns: number): BattleResult => ({
  outcome: 'won',
  forfeited: false,
  left,
  hpPermille,
  turns,
  redKos: 6,
});
const loss = (redKos: number, extra: Partial<BattleResult> = {}): BattleResult => ({
  outcome: 'lost',
  forfeited: false,
  left: 0,
  hpPermille: 0,
  turns: 20,
  redKos,
  ...extra,
});

describe('battleScore v1 (section 10.1)', () => {
  it('scores the documented example as 736', () => {
    expect(battleScore(win(3, 410, 19))).toEqual({
      score: 736,
      scoreV: SCORE_VERSION,
      breakdown: { win: 500, left: 150, hp: 62, pace: 24, kos: 0, coach: 0 },
    });
  });

  it.each([
    ['perfect win', win(6, 1000, 6), 1000],
    ['perfect win, faster than six turns is still 50 pace', win(6, 1000, 6), 1000],
    ['one left on 1 permille at 31 turns', win(1, 1, 31), 550],
    ['pace at 7 turns', win(1, 100, 7), 500 + 50 + 15 + 48],
    ['pace at 30 turns', win(1, 100, 30), 500 + 50 + 15 + 2],
    ['pace floors at 0', win(1, 100, 200), 500 + 50 + 15],
    ['loss with 3 KOs', loss(3), 120],
    ['loss with no KOs', loss(0), 0],
    ['draw caps at 200', { ...loss(6), outcome: 'draw' as const }, 200],
    [
      'forfeit with 5 KOs and two left',
      loss(5, { forfeited: true, left: 2, hpPermille: 200 }),
      200,
    ],
    ['coach on the example win', { ...win(3, 410, 19), coachUsed: true }, 711],
    ['coach never goes below 0', { ...loss(0), coachUsed: true }, 0],
  ])('%s', (_label, result, expected) => {
    expect(battleScore(result).score).toBe(expected);
  });

  it('ranks every win above every loss', () => {
    expect(battleScore(win(1, 1, 400)).score).toBeGreaterThan(
      battleScore({ ...loss(6), outcome: 'draw' }).score,
    );
  });
});

describe('boundsCheck', () => {
  it.each([
    ['a win without six KOs', { ...win(3, 410, 19), redKos: 5 }, 'a win needs redKos = 6'],
    ['a win with nothing left', win(0, 0, 19), 'a win needs left >= 1'],
    ['a win in five turns', win(3, 410, 5), 'a win needs turns >= 6'],
    ['a forfeited win', { ...win(3, 410, 19), forfeited: true }, 'a win cannot be forfeited'],
    ['HP above 1000', win(6, 1001, 10), 'hpPermille must be 0-1000'],
    ['seven left', win(7, 500, 10), 'left must be 0-6'],
    ['a fractional turn', win(3, 410, 19.5), 'turns must be 0-501'],
    [
      'a draw with something left',
      { ...loss(6), outcome: 'draw' as const, left: 1, hpPermille: 10 },
      'a draw needs left = 0 and redKos = 6',
    ],
    [
      'a plain loss with Pokémon left',
      loss(2, { left: 2, hpPermille: 100 }),
      'a loss needs left = 0 (unless forfeited)',
    ],
    ['a loss with six KOs', loss(6), 'a loss cannot have six Red KOs (that is a draw)'],
    ['HP with nothing left', loss(2, { hpPermille: 5 }), 'hpPermille must be 0 with nothing left'],
    ['more HP than the survivors allow', win(1, 400, 10), 'hpPermille is above what left allows'],
    [
      'a journal shorter than the turns',
      { ...win(3, 410, 19), journalLength: 10 },
      'journal length is inconsistent with turns',
    ],
    [
      'a journal far longer than the turns',
      { ...win(3, 410, 19), journalLength: 30 },
      'journal length is inconsistent with turns',
    ],
    [
      'a journal over the cap',
      { ...win(3, 410, 19), journalLength: 10_001 },
      'journal must have 0-10000 actions',
    ],
  ])('rejects %s', (_label, result, error) => {
    const check = boundsCheck(result as BattleResult);
    expect(check.ok).toBe(false);
    expect(check.ok === false && check.errors).toContain(error);
    expect(() => battleScore(result as BattleResult)).toThrow(RangeError);
  });

  it('accepts journals from turns - 1 (forfeit) to turns + 5 (forced switches)', () => {
    for (const journalLength of [18, 19, 24]) {
      expect(boundsCheck({ ...win(3, 410, 19), journalLength }).ok).toBe(true);
    }
  });
});

describe('resultFromState', () => {
  const { puzzle } = summitGameModule.generate({ seed: 'score-test', difficulty: 'medium' });
  const run = (...moves: SummitMove[]) =>
    moves.reduce(
      (state, move) => summitGameModule.applyMove(state, move).state,
      summitGameModule.init(puzzle),
    );

  it('reads left, HP, turns and KOs from the last record', () => {
    const state = run(
      { type: 'start' },
      ...craftBattle({
        turn: 19,
        outcome: 'won',
        pFainted: [0, 2, 4],
        pHp: 0.82,
        rFainted: [0, 1, 2, 3, 4, 5],
      }).map((record): SummitMove => ({ type: 'turn', record })),
    );
    const result = resultFromState(state)!;
    expect(result).toEqual({
      outcome: 'won',
      forfeited: false,
      left: 3,
      hpPermille: 410,
      turns: 19,
      redKos: 6,
      journalLength: 19,
    });
    expect(battleScore(result).score).toBe(736);
  });

  it('is null while playing or when voided, and full health for an instant forfeit', () => {
    expect(resultFromState(run({ type: 'start' }))).toBeNull();
    expect(resultFromState(run({ type: 'void', reason: 'replay_rejected' }))).toBeNull();
    expect(resultFromState(run({ type: 'start' }, { type: 'forfeit' }))).toMatchObject({
      outcome: 'lost',
      forfeited: true,
      left: 6,
      hpPermille: 1000,
      turns: 0,
      redKos: 0,
    });
  });
});
