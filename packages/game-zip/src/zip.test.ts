import { describe, expect, it } from 'vitest';
import { zipGameModule } from './zip-game-module.js';
import { encode, decode } from './encode.js';
import { applyMove, initPlay, isSolved, hintMove, legalExtends } from './play.js';
import { isValidSolution, solve, isUnique } from './solver.js';
import { relabelByPathOrder } from './grid.js';
import type { ZipPuzzle } from './types.js';

const SEEDS = ['zip-a', 'zip-b'];

describe('zip encode/decode', () => {
  it('round-trips generated puzzles', () => {
    for (const seed of SEEDS) {
      const { puzzle } = zipGameModule.generate({ seed, difficulty: 'easy' });
      expect(decode(encode(puzzle))).toEqual(puzzle);
    }
  });
});

describe('zip generation properties', () => {
  for (const difficulty of ['easy', 'medium', 'hard'] as const) {
    it(`is unique and valid for ${difficulty}`, () => {
      for (const seed of SEEDS) {
        const { puzzle, solution } = zipGameModule.generate({ seed, difficulty });
        expect(solve(puzzle, 2).length).toBe(1);
        expect(isValidSolution(puzzle, solution.order)).toBe(true);
        expect(encode(puzzle)).toBe(encode(zipGameModule.generate({ seed, difficulty }).puzzle));
      }
    });
  }
});

describe('zip play', () => {
  it('rejects illegal moves without mutation', () => {
    const { puzzle } = zipGameModule.generate({ seed: 'play-1', difficulty: 'easy' });
    let state = initPlay(puzzle);
    const head = state.path[0]!;
    const illegal = head + puzzle.cols + 2;
    const before = state;
    const result = applyMove(state, { type: 'extend', to: illegal });
    expect(result.valid).toBe(false);
    expect(result.state).toBe(before);
  });

  it('backtrack never removes start cell', () => {
    const { puzzle } = zipGameModule.generate({ seed: 'play-2', difficulty: 'easy' });
    let state = initPlay(puzzle);
    const r = applyMove(state, { type: 'backtrack' });
    expect(r.valid).toBe(false);
    expect(r.state.path.length).toBe(1);
  });

  it('isSolved when path fills grid', () => {
    const { puzzle, solution } = zipGameModule.generate({ seed: 'play-3', difficulty: 'easy' });
    let state = initPlay(puzzle);
    for (let i = 1; i < solution.order.length; i++) {
      const step = applyMove(state, { type: 'extend', to: solution.order[i]! });
      expect(step.valid).toBe(true);
      state = step.state;
    }
    expect(isSolved(state)).toBe(true);
  });
});

describe('zip hints', () => {
  it('reveals next cell on valid prefix', () => {
    const { puzzle, solution } = zipGameModule.generate({ seed: 'hint-1', difficulty: 'easy' });
    const state = initPlay(puzzle);
    const hint = hintMove(state);
    expect(hint?.type).toBe('extend');
    if (hint?.type === 'extend') {
      expect(hint.to).toBe(solution.order[1]);
    }
  });

  it('forced tier when one legal continuation', () => {
    const { puzzle, solution } = zipGameModule.generate({ seed: 'hint-2', difficulty: 'easy' });
    let state = initPlay(puzzle);
    while (legalExtends(state).length !== 1 && state.path.length < solution.order.length - 1) {
      const next = solution.order[state.path.length]!;
      state = applyMove(state, { type: 'extend', to: next }).state;
    }
    if (legalExtends(state).length === 1) {
      const hint = hintMove(state);
      expect(hint?.type).toBe('extend');
    }
  });
});

describe('zip golden encodings', () => {
  it('matches fixed seed snapshots', () => {
    const golden: Record<string, string> = {
      'golden-easy-1': zipGameModule.encode(
        zipGameModule.generate({ seed: 'golden-easy-1', difficulty: 'easy' }).puzzle,
      ),
      'golden-medium-1': zipGameModule.encode(
        zipGameModule.generate({ seed: 'golden-medium-1', difficulty: 'medium' }).puzzle,
      ),
    };
    expect(golden['golden-easy-1']).toMatchSnapshot();
    expect(golden['golden-medium-1']).toMatchSnapshot();
  });
});

describe('zip solver hand-built', () => {
  it('finds multiple solutions on ambiguous 2x2 open grid', () => {
    const puzzle: ZipPuzzle = {
      rows: 2,
      cols: 2,
      waypoints: [
        { cell: 0, label: 1 },
        { cell: 3, label: 2 },
      ],
      walls: [],
      version: 1,
    };
    expect(solve(puzzle, 2).length).toBeGreaterThanOrEqual(2);
  });
});

describe('zip minimality sample', () => {
  it('removing a non-1 waypoint breaks uniqueness when at floor', () => {
    const { puzzle, solution } = zipGameModule.generate({ seed: 'min-1', difficulty: 'easy' });
    const removable = puzzle.waypoints.filter((w) => w.label !== 1);
    if (removable.length <= 1) return;
    const target = removable[removable.length - 1]!;
    const remaining = puzzle.waypoints.filter((w) => w.cell !== target.cell);
    const trial = {
      ...puzzle,
      waypoints: relabelByPathOrder(solution.order, remaining),
    };
    if (trial.waypoints.length >= 4) {
      expect(isUnique(trial)).toBe(false);
    }
  });
});
