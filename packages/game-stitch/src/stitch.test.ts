import { describe, expect, it } from 'vitest';
import { stitchGameModule } from './stitch-game-module.js';
import { encode, decode } from './encode.js';
import { applyMove, initPlay, isSolved, hintMove, legalExtends } from './play.js';
import { isValidSolution, solve, isUnique, solvePuzzle } from './solver.js';
import { addConstraint } from './generate.js';
import { relabelByPathOrder } from './grid.js';
import type { StitchPuzzle } from './types.js';

/** Uniqueness sample (spec §11) — denser than 2 seeds, CI-friendly. */
const PROPERTY_SEEDS = Array.from({ length: 16 }, (_, i) => `stitch-prop-${i}`);
const HARD_SEEDS = Array.from({ length: 6 }, (_, i) => `stitch-hard-${i}`);
const QUICK_SEEDS = ['stitch-a', 'stitch-b'];

describe('stitch encode/decode', () => {
  it('round-trips generated puzzles and preserves version', () => {
    for (const seed of QUICK_SEEDS) {
      const { puzzle } = stitchGameModule.generate({ seed, difficulty: 'easy' });
      const again = decode(encode(puzzle));
      expect(encode(again)).toBe(encode(puzzle));
      expect(again.version).toBe(puzzle.version);
    }
  });

  it('rejects malformed puzzle shapes on encode', () => {
    const { puzzle } = stitchGameModule.generate({ seed: 'bad-shape', difficulty: 'easy' });
    expect(() =>
      encode({
        ...puzzle,
        waypoints: [{ cell: 0, label: 1 }],
      }),
    ).toThrow(/at least waypoints/i);
  });
});

describe('stitch generation properties', () => {
  for (const difficulty of ['easy', 'medium'] as const) {
    it(`is unique and valid for ${difficulty} (property sample)`, () => {
      for (const seed of PROPERTY_SEEDS) {
        const { puzzle, solution } = stitchGameModule.generate({ seed, difficulty });
        expect(solve(puzzle, 2).length).toBe(1);
        expect(isValidSolution(puzzle, solution.order)).toBe(true);
        expect(solution.order[solution.order.length - 1]).toBe(
          puzzle.waypoints.find(
            (w) => w.label === Math.max(...puzzle.waypoints.map((x) => x.label)),
          )!.cell,
        );
        expect(encode(puzzle)).toBe(encode(stitchGameModule.generate({ seed, difficulty }).puzzle));
      }
    }, 45_000);
  }

  it('is unique and valid for hard (property sample)', () => {
    for (const seed of HARD_SEEDS) {
      const { puzzle, solution } = stitchGameModule.generate({ seed, difficulty: 'hard' });
      expect(solve(puzzle, 2).length).toBe(1);
      expect(isValidSolution(puzzle, solution.order)).toBe(true);
    }
  }, 90_000);

  it('always starts at 1 and ends at K', () => {
    for (const seed of [...QUICK_SEEDS, 'end-a', 'end-b', 'end-c']) {
      const { puzzle, solution } = stitchGameModule.generate({ seed, difficulty: 'easy' });
      const maxLabel = Math.max(...puzzle.waypoints.map((w) => w.label));
      const start = puzzle.waypoints.find((w) => w.label === 1)!;
      const end = puzzle.waypoints.find((w) => w.label === maxLabel)!;
      expect(solution.order[0]).toBe(start.cell);
      expect(solution.order[solution.order.length - 1]).toBe(end.cell);
      expect(puzzle.version).toBe(2);
    }
  });

  it('keeps at least the band waypoint floor', () => {
    for (const seed of PROPERTY_SEEDS.slice(0, 8)) {
      const { puzzle } = stitchGameModule.generate({ seed, difficulty: 'medium' });
      expect(puzzle.waypoints.length).toBeGreaterThanOrEqual(5);
    }
  }, 45_000);
});

describe('stitch play', () => {
  it('rejects illegal moves with reasons without mutation', () => {
    const { puzzle } = stitchGameModule.generate({ seed: 'play-1', difficulty: 'easy' });
    const state = initPlay(puzzle);
    const head = state.path[0]!;
    const diagonal = head + puzzle.cols + 1;
    const before = state;
    const result = applyMove(state, { type: 'extend', to: diagonal });
    expect(result.valid).toBe(false);
    expect(result.reason).toBeTruthy();
    expect(result.state).toBe(before);
  });

  it('rejects extending through a wall', () => {
    const puzzle: StitchPuzzle = {
      rows: 2,
      cols: 2,
      waypoints: [
        { cell: 0, label: 1 },
        { cell: 3, label: 2 },
      ],
      walls: [{ a: 0, b: 1 }],
      version: 2,
    };
    const state = initPlay(puzzle);
    const blocked = applyMove(state, { type: 'extend', to: 1 });
    expect(blocked.valid).toBe(false);
    expect(blocked.reason).toBe('walled');
    expect(blocked.state.path).toEqual([0]);
    expect(legalExtends(state)).not.toContain(1);
    expect(legalExtends(state)).toContain(2);
  });

  it('backtrack at start uses at-start reason', () => {
    const { puzzle } = stitchGameModule.generate({ seed: 'play-2', difficulty: 'easy' });
    const state = initPlay(puzzle);
    const r = applyMove(state, { type: 'backtrack' });
    expect(r.valid).toBe(false);
    expect(r.reason).toBe('at-start');
    expect(r.state.path.length).toBe(1);
  });

  it('isSolved when path fills grid and ends on K', () => {
    const { puzzle, solution } = stitchGameModule.generate({ seed: 'play-3', difficulty: 'easy' });
    let state = initPlay(puzzle);
    for (let i = 1; i < solution.order.length; i++) {
      const step = applyMove(state, { type: 'extend', to: solution.order[i]! });
      expect(step.valid).toBe(true);
      state = step.state;
    }
    expect(isSolved(state)).toBe(true);
  });

  it('module applyMove surfaces reason', () => {
    const { puzzle } = stitchGameModule.generate({ seed: 'play-reason', difficulty: 'easy' });
    const state = stitchGameModule.init(puzzle);
    const r = stitchGameModule.applyMove(state, { type: 'backtrack' });
    expect(r.valid).toBe(false);
    expect(r.reason).toBe('at-start');
  });
});

describe('stitch hints', () => {
  it('reveals next cell on valid prefix', () => {
    const { puzzle, solution } = stitchGameModule.generate({ seed: 'hint-1', difficulty: 'easy' });
    const state = initPlay(puzzle);
    const hint = hintMove(state);
    expect(hint?.type).toBe('extend');
    if (hint?.type === 'extend') {
      expect(hint.to).toBe(solution.order[1]);
    }
  });

  it('forced tier when one legal continuation', () => {
    const { puzzle, solution } = stitchGameModule.generate({ seed: 'hint-2', difficulty: 'easy' });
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

  it('suggests backtrack after divergence', () => {
    const { puzzle, solution } = stitchGameModule.generate({
      seed: 'hint-div',
      difficulty: 'easy',
    });
    let state = initPlay(puzzle);
    state = applyMove(state, { type: 'extend', to: solution.order[1]! }).state;
    const wrong = legalExtends(state).find((c) => c !== solution.order[2]);
    if (!wrong) return;
    state = applyMove(state, { type: 'extend', to: wrong }).state;
    const hint = hintMove(state);
    expect(hint?.type).toBe('backtrack');
  });
});

describe('stitch golden encodings', () => {
  it('matches fixed seed snapshots', () => {
    const golden: Record<string, string> = {
      'golden-easy-1': stitchGameModule.encode(
        stitchGameModule.generate({ seed: 'golden-easy-1', difficulty: 'easy' }).puzzle,
      ),
      'golden-medium-1': stitchGameModule.encode(
        stitchGameModule.generate({ seed: 'golden-medium-1', difficulty: 'medium' }).puzzle,
      ),
      'golden-hard-1': stitchGameModule.encode(
        stitchGameModule.generate({ seed: 'golden-hard-1', difficulty: 'hard' }).puzzle,
      ),
    };
    expect(golden['golden-easy-1']).toMatchSnapshot();
    expect(golden['golden-medium-1']).toMatchSnapshot();
    expect(golden['golden-hard-1']).toMatchSnapshot();
  }, 60_000);
});

describe('stitch solver hand-built', () => {
  it('finds multiple solutions on sparse 3x3 corner-to-corner', () => {
    // End-on-K: many Hamiltonian paths from 0 → 8 on an open 3×3.
    const puzzle: StitchPuzzle = {
      rows: 3,
      cols: 3,
      waypoints: [
        { cell: 0, label: 1 },
        { cell: 8, label: 2 },
      ],
      walls: [],
      version: 2,
    };
    expect(solve(puzzle, 3).length).toBeGreaterThanOrEqual(2);
  });

  it('only accepts solutions that end on K', () => {
    const puzzle: StitchPuzzle = {
      rows: 3,
      cols: 3,
      waypoints: [
        { cell: 0, label: 1 },
        { cell: 8, label: 2 },
      ],
      walls: [],
      version: 2,
    };
    const sols = solve(puzzle, 8);
    expect(sols.length).toBeGreaterThan(0);
    for (const s of sols) {
      expect(s.order[s.order.length - 1]).toBe(8);
    }
  });

  it('records nonzero backtrack depth on dead-end boards', () => {
    const puzzle: StitchPuzzle = {
      rows: 2,
      cols: 2,
      waypoints: [
        { cell: 0, label: 1 },
        { cell: 3, label: 2 },
      ],
      walls: [
        { a: 0, b: 1 },
        { a: 0, b: 2 },
      ],
      version: 2,
    };
    const { trace, solutions } = solvePuzzle(puzzle, 2, true);
    expect(solutions.length).toBe(0);
    expect(trace.backtrackDepth).toBeGreaterThan(0);
  });
});

describe('stitch addConstraint', () => {
  it('places a waypoint or wall that removes an alternate solution', () => {
    const puzzle: StitchPuzzle = {
      rows: 3,
      cols: 3,
      waypoints: [
        { cell: 0, label: 1 },
        { cell: 8, label: 2 },
      ],
      walls: [],
      version: 2,
    };
    const sols = solve(puzzle, 3);
    expect(sols.length).toBeGreaterThanOrEqual(2);
    const canonical = sols[0]!.order;
    const tighter = addConstraint(puzzle, sols, canonical);
    expect(
      isUnique(tighter) ||
        tighter.walls.length > puzzle.walls.length ||
        tighter.waypoints.length > puzzle.waypoints.length,
    ).toBe(true);
  });
});

describe('stitch minimality sample', () => {
  it('removing an interior waypoint breaks uniqueness when near floor', () => {
    const { puzzle, solution } = stitchGameModule.generate({ seed: 'min-1', difficulty: 'easy' });
    const maxLabel = Math.max(...puzzle.waypoints.map((w) => w.label));
    const removable = puzzle.waypoints.filter((w) => w.label !== 1 && w.label !== maxLabel);
    if (removable.length === 0) return;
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

describe('stitch isValidSolution endpoint', () => {
  it('rejects solutions that do not end on max waypoint', () => {
    const { puzzle, solution } = stitchGameModule.generate({
      seed: 'valid-end',
      difficulty: 'easy',
    });
    const maxLabel = Math.max(...puzzle.waypoints.map((w) => w.label));
    const shifted = {
      ...puzzle,
      waypoints: puzzle.waypoints.map((w) =>
        w.label === maxLabel ? { ...w, cell: solution.order[solution.order.length - 2]! } : w,
      ),
    };
    expect(isValidSolution(shifted, solution.order)).toBe(false);
  });
});
