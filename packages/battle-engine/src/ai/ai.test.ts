import { describe, expect, it } from 'vitest';
import { makeRng, type Rng } from '@encore/engine-core';
import { greedyAi } from './greedy.js';
import { randomAi } from './random.js';
import { getAi, registerAi } from './index.js';
import type { AiContext, ScoredMove } from './registry.js';
const move = (idx: number, props: Partial<ScoredMove> = {}): ScoredMove => ({
  idx,
  min: 20,
  max: 30,
  accuracy: 100,
  targetHp: 100,
  status: false,
  effectiveness: 1,
  ...props,
});
const rngAt = (roll: number): Rng => ({ ...makeRng('crafted'), next: () => roll });
const context = (moves: ScoredMove[], changes: Partial<AiContext> = {}): AiContext => ({
  moves,
  switches: [{ idx: 1, moves: [move(0)] }],
  needSwitch: false,
  rng: rngAt(0.5),
  params: {},
  ...changes,
});
describe('greedy/random AI rules', () => {
  it('greedy-lite (easy tier): mistake swaps in a random move, drawing nothing at 0', () => {
    const moves = [move(0, { max: 101 }), move(1)];
    let draws = 0;
    const counting: Rng = { ...makeRng('count'), next: () => (draws++, 0.5) };
    expect(greedyAi(context(moves, { rng: counting }))).toEqual({ type: 'move', idx: 0 });
    expect(draws).toBe(0);
    const pick: Rng = { ...makeRng('pick'), next: () => 0.1, pick: (list) => list[1]! };
    expect(greedyAi(context(moves, { rng: pick, params: { mistake: 0.4 } }))).toEqual({
      type: 'move',
      idx: 1,
    });
    expect(greedyAi(context(moves, { rng: rngAt(0.9), params: { mistake: 0.4 } }))).toEqual({
      type: 'move',
      idx: 0,
    });
  });
  it('chooses KO-capable moves first and breaks KO ties by accuracy', () => {
    expect(
      greedyAi(
        context([
          move(0, { max: 100, accuracy: 70 }),
          move(1, { max: 101, accuracy: 90 }),
          move(2, { min: 80, max: 90 }),
        ]),
      ),
    ).toEqual({ type: 'move', idx: 1 });
  });
  it('scores mid-roll times accuracy and uses stable slot tie-breaks', () => {
    expect(
      greedyAi(
        context([
          move(0, { min: 50, max: 90, accuracy: 50 }),
          move(1, { min: 50, max: 70 }),
          move(2, { min: 50, max: 70 }),
        ]),
      ),
    ).toEqual({ type: 'move', idx: 1 });
  });
  it('uses the 12% status branch only when no damaging move is super effective', () => {
    const moves = [move(0), move(1, { status: true, min: 0, max: 0 })];
    expect(greedyAi(context(moves, { rng: rngAt(0.119) }))).toEqual({ type: 'move', idx: 1 });
    expect(greedyAi(context(moves, { rng: rngAt(0.12) }))).toEqual({ type: 'move', idx: 0 });
    expect(
      greedyAi(context([move(0, { effectiveness: 2 }), moves[1]!], { rng: rngAt(0) })),
    ).toEqual({ type: 'move', idx: 0 });
  });
  it('falls back to status when no damage move exists and never voluntarily switches', () => {
    expect(greedyAi(context([move(2, { status: true, min: 0, max: 0 })]))).toEqual({
      type: 'move',
      idx: 2,
    });
    expect(
      greedyAi(
        context([move(0)], { switches: [{ idx: 1, moves: [move(0, { min: 200, max: 300 })] }] }),
      ),
    ).toEqual({ type: 'move', idx: 0 });
  });
  it('chooses the strongest forced replacement and random AI chooses legal actions', () => {
    const ctx = context([], {
      needSwitch: true,
      switches: [
        { idx: 1, moves: [move(0)] },
        { idx: 2, moves: [move(0, { min: 50, max: 80 })] },
      ],
    });
    expect(greedyAi(ctx)).toEqual({ type: 'switch', idx: 2 });
    expect([1, 2]).toContain((randomAi(ctx) as { idx: number }).idx);
    expect(randomAi(context([move(3)]))).toEqual({ type: 'move', idx: 3 });
  });
  it('registers extensible profiles and rejects missing/duplicate ids', () => {
    expect(getAi('greedy')).toBe(greedyAi);
    registerAi('test-profile', randomAi);
    expect(getAi('test-profile')).toBe(randomAi);
    expect(() => registerAi('test-profile', randomAi)).toThrow();
    expect(() => getAi('unknown')).toThrow();
  });
});
