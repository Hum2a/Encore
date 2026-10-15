import { describe, expect, it } from 'vitest';
import { craftRecord } from './__fixtures__/records.js';
import { encodeSummit } from './encode.js';
import {
  applySummitMove,
  createSummitModule,
  summitGameModule,
  turnsAfterUndo,
} from './summit-module.js';
import { MAX_JOURNAL_ACTIONS, type SummitMove, type SummitPlayState } from './types.js';

const { puzzle } = summitGameModule.generate({ seed: 'module-test', difficulty: 'medium' });

function play(...moves: SummitMove[]): {
  state: SummitPlayState;
  reasons: Array<string | undefined>;
} {
  let state = summitGameModule.init(puzzle);
  const reasons: Array<string | undefined> = [];
  for (const move of moves) {
    const result = summitGameModule.applyMove(state, move);
    reasons.push(result.valid ? undefined : result.reason);
    state = result.state;
  }
  return { state, reasons };
}

const turn = (n: number, extra: Parameters<typeof craftRecord>[0] = { turn: n }) =>
  ({ type: 'turn', record: craftRecord({ ...extra, turn: n }) }) as const;

describe('summitGameModule', () => {
  it('describes the flagship challenge', () => {
    expect(summitGameModule).toMatchObject({
      id: 'summit',
      displayName: 'Summit',
      generatorVersion: 1,
      difficulties: ['easy', 'medium', 'hard'],
    });
    expect(summitGameModule.generate({ seed: 'x', difficulty: 'hard' }).puzzle.tier).toBe('hard');
    expect(() => createSummitModule('summit-nobody')).toThrow(/Unknown Summit challenge/);
  });

  it('treats solve and isUnique as trivial on valid puzzles (fair day replaces uniqueness)', () => {
    expect(summitGameModule.solve(puzzle)).toEqual([{ balanceScore: 100, balancePassed: true }]);
    expect(summitGameModule.isUnique(puzzle)).toBe(true);
    const tampered = { ...puzzle, engineVersion: '@pkmn/sim@0.0.1' };
    expect(summitGameModule.solve(tampered)).toEqual([]);
    expect(summitGameModule.isUnique(tampered)).toBe(false);
    expect(summitGameModule.gradeDifficulty(puzzle)).toEqual({
      score: 0,
      band: 'medium',
      trace: { forcedSteps: 0, backtrackDepth: 0, branchingFactor: 0 },
    });
    expect(summitGameModule.hint(summitGameModule.init(puzzle))).toBeNull();
  });

  it('encodes and decodes through the module', () => {
    expect(summitGameModule.decode(summitGameModule.encode(puzzle))).toEqual(puzzle);
    expect(summitGameModule.encode(puzzle)).toBe(encodeSummit(puzzle));
  });
});

describe('reducer phases', () => {
  it('starts in the lead phase with the default lead', () => {
    expect(summitGameModule.init(puzzle)).toEqual({
      puzzle,
      phase: 'lead',
      lead: 0,
      turns: [],
      outcome: null,
      forfeited: false,
      voidReason: null,
    });
  });

  it('lets the lead change until start, then locks it', () => {
    const { state, reasons } = play(
      { type: 'lead', idx: 3 },
      { type: 'lead', idx: 6 },
      { type: 'start' },
      { type: 'lead', idx: 1 },
      { type: 'start' },
    );
    expect(reasons).toEqual([undefined, 'bad-lead', undefined, 'phase', 'phase']);
    expect(state).toMatchObject({ phase: 'battle', lead: 3 });
  });

  it('only accepts turns and forfeits during the battle', () => {
    expect(play(turn(1)).reasons).toEqual(['phase']);
    expect(play({ type: 'forfeit' }).reasons).toEqual(['phase']);
  });

  it('appends well-formed records in order and rejects bad ones', () => {
    const { state, reasons } = play(
      { type: 'start' },
      turn(1),
      turn(2),
      turn(1),
      turn(3, { turn: 3, action: { type: 'move', idx: 4 } }),
      { type: 'turn', record: { ...craftRecord({ turn: 3 }), logHash: -1 } },
      turn(3, { turn: 3, action: { type: 'switch', idx: 2 } }),
    );
    expect(reasons).toEqual([
      undefined,
      undefined,
      undefined,
      'bad-record: turn number went backwards',
      'bad-record: bad action',
      'bad-record: bad log hash',
      undefined,
    ]);
    expect(state.turns).toHaveLength(3);
    expect(state.phase).toBe('battle');
  });

  it('ends on a win, loss or tie (draw)', () => {
    const won = play(
      { type: 'start' },
      turn(9, { turn: 9, outcome: 'won', rFainted: [0, 1, 2, 3, 4, 5] }),
    );
    expect(won.state).toMatchObject({ phase: 'over', outcome: 'won' });
    expect(summitGameModule.isSolved(won.state)).toBe(true);
    expect(summitGameModule.isFailed!(won.state)).toBe(false);

    const lost = play({ type: 'start' }, turn(9, { turn: 9, outcome: 'lost' }));
    expect(lost.state.outcome).toBe('lost');
    expect(summitGameModule.isFailed!(lost.state)).toBe(true);

    const tie = play({ type: 'start' }, turn(500, { turn: 500, outcome: 'tie' }));
    expect(tie.state.outcome).toBe('draw');
    expect(summitGameModule.isFailed!(tie.state)).toBe(true);
  });

  it('forfeits as a loss and rejects anything afterwards', () => {
    const { state, reasons } = play({ type: 'start' }, turn(1), { type: 'forfeit' }, turn(2), {
      type: 'void',
      reason: 'replay_rejected',
    });
    expect(reasons).toEqual([undefined, undefined, undefined, 'over', 'over']);
    expect(state).toMatchObject({ phase: 'over', outcome: 'lost', forfeited: true });
  });

  it('voids with no result and no streak effect', () => {
    for (const before of [[], [{ type: 'start' } as const, turn(1)]]) {
      const { state } = play(...before, { type: 'void', reason: 'version_mismatch' });
      expect(state).toMatchObject({
        phase: 'over',
        outcome: 'void',
        voidReason: 'version_mismatch',
      });
      expect(summitGameModule.isSolved(state)).toBe(false);
      expect(summitGameModule.isFailed!(state)).toBe(false);
    }
    expect(play({ type: 'void', reason: '' }).reasons).toEqual(['bad-void']);
  });

  it('caps the journal', () => {
    const started = play({ type: 'start' }).state;
    const full: SummitPlayState = {
      ...started,
      turns: Array.from({ length: MAX_JOURNAL_ACTIONS }, () => craftRecord({ turn: 1 })),
    };
    expect(applySummitMove(full, turn(1)).reason).toBe('journal-full');
  });

  it('never mutates the previous state', () => {
    const before = play({ type: 'start' }).state;
    const frozen = JSON.stringify(before);
    applySummitMove(before, turn(1));
    applySummitMove(before, { type: 'forfeit' });
    expect(JSON.stringify(before)).toBe(frozen);
  });
});

describe('undo (practice only)', () => {
  it('is rejected for official and archive attempts at every phase', () => {
    const { reasons } = play(
      { type: 'undo' },
      { type: 'start' },
      turn(1),
      { type: 'undo' },
      { type: 'forfeit' },
      { type: 'undo' },
    );
    expect(reasons).toEqual([
      'not-practice',
      undefined,
      undefined,
      'not-practice',
      undefined,
      'not-practice',
    ]);
  });

  it('undoes a move together with the forced switch that followed it', () => {
    const fainting = {
      type: 'turn',
      record: { ...craftRecord({ turn: 2, pFainted: [0] }) },
    } as const;
    const pending = {
      ...fainting,
      record: { ...fainting.record, snapshot: { ...fainting.record.snapshot, needSwitch: true } },
    };
    const switched = {
      type: 'turn',
      record: craftRecord({ turn: 2, action: { type: 'switch', idx: 1 }, pFainted: [0] }),
    } as const;
    const state = play({ type: 'practice' }, { type: 'start' }, turn(1), pending, switched).state;
    expect(turnsAfterUndo(state)).toHaveLength(1);
    // Undo while the forced switch is still pending also returns to turn 1's decision.
    const mid = play({ type: 'practice' }, { type: 'start' }, turn(1), pending).state;
    expect(applySummitMove(mid, { type: 'undo' }).state.turns).toHaveLength(1);
  });

  it('can only mark a practice attempt before the battle starts', () => {
    expect(play({ type: 'start' }, { type: 'practice' }).reasons).toEqual([undefined, 'phase']);
    expect(play({ type: 'practice' }).state.practice).toBe(true);
  });

  it('drops the last record, reopens a finished practice battle and reverses a give-up', () => {
    const won = play(
      { type: 'practice' },
      { type: 'start' },
      turn(1),
      turn(2, { turn: 2, outcome: 'won', rFainted: [0, 1, 2, 3, 4, 5] }),
    ).state;
    expect(won.outcome).toBe('won');
    const undone = applySummitMove(won, { type: 'undo' });
    expect(undone.valid).toBe(true);
    expect(undone.state).toMatchObject({ phase: 'battle', outcome: null });
    expect(undone.state.turns).toHaveLength(1);

    const gaveUp = play({ type: 'practice' }, { type: 'start' }, turn(1), {
      type: 'forfeit',
    }).state;
    const back = applySummitMove(gaveUp, { type: 'undo' }).state;
    expect(back).toMatchObject({ phase: 'battle', outcome: null, forfeited: false });
    expect(back.turns).toHaveLength(1);

    expect(play({ type: 'practice' }, { type: 'start' }, { type: 'undo' }).reasons.at(-1)).toBe(
      'nothing-to-undo',
    );
    const voided = play({ type: 'practice' }, { type: 'void', reason: 'replay_rejected' }).state;
    expect(applySummitMove(voided, { type: 'undo' }).reason).toBe('void');
  });
});
