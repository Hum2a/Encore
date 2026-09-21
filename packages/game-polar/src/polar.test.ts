import { describe, expect, it } from 'vitest';
import { decode } from './encode.js';
import { polarGameModule } from './polar-game-module.js';
import { applyMove, hintMove, initPlay, isSolved } from './play.js';
import { conflictCells } from './rules.js';
import { sizeForDifficulty } from './types.js';

const BANDS = ['easy', 'medium', 'hard'] as const;

describe('polarGameModule', () => {
  it('generates deterministic unique puzzles', () => {
    const a = polarGameModule.generate({ seed: 'polar-det-1', difficulty: 'easy' });
    const b = polarGameModule.generate({ seed: 'polar-det-1', difficulty: 'easy' });
    expect(a.puzzle.givens).toEqual(b.puzzle.givens);
    expect(a.solution.grid).toEqual(b.solution.grid);
    expect(polarGameModule.isUnique(a.puzzle)).toBe(true);
    expect(polarGameModule.solve(a.puzzle, 2)).toHaveLength(1);
  });

  it('keeps a unique solution across a spread of seeds', () => {
    for (const difficulty of BANDS) {
      for (let i = 0; i < 20; i++) {
        const { puzzle, solution } = polarGameModule.generate({
          seed: `polar-fuzz-${difficulty}-${i}`,
          difficulty,
        });
        expect(puzzle.size).toBe(sizeForDifficulty(difficulty));
        expect(polarGameModule.solve(puzzle, 2)).toEqual([solution]);
        const encoded = polarGameModule.encode(puzzle);
        expect(decode(encoded)).toEqual(puzzle);
        expect(encoded).not.toBe(solution.grid.join(''));
      }
    }
  });

  it('varies by seed and keeps hard at least as open as medium', () => {
    const medium = polarGameModule.generate({ seed: 'polar-a', difficulty: 'medium' });
    const hard = polarGameModule.generate({ seed: 'polar-a', difficulty: 'hard' });
    const other = polarGameModule.generate({ seed: 'polar-b', difficulty: 'easy' });
    expect(medium.puzzle.givens).not.toEqual(other.puzzle.givens);
    const mediumGivens = medium.puzzle.givens.filter((g) => g > 0).length;
    const hardGivens = hard.puzzle.givens.filter((g) => g > 0).length;
    expect(hardGivens).toBeLessThanOrEqual(mediumGivens);
  });

  it('plays to the solution, rejects givens, and undo clears solved', () => {
    const { puzzle, solution } = polarGameModule.generate({
      seed: 'polar-play',
      difficulty: 'easy',
    });
    let state = initPlay(puzzle, solution.grid);
    expect(isSolved(state)).toBe(false);

    const given = puzzle.givens.findIndex((g) => g > 0);
    state = applyMove(state, { type: 'select', cell: given }).state;
    expect(applyMove(state, { type: 'paint', value: 1 }).valid).toBe(false);

    for (let i = 0; i < puzzle.givens.length; i++) {
      if ((state.board[i] ?? 0) > 0) continue;
      state = applyMove(state, { type: 'place', cell: i, value: solution.grid[i] as 1 | 2 }).state;
    }
    expect(isSolved(state)).toBe(true);

    const broken = applyMove(state, { type: 'undo' });
    expect(broken.valid).toBe(true);
    expect(isSolved(broken.state)).toBe(false);
    expect(conflictCells(broken.state.board, puzzle.size).size).toBe(0);
  });

  it('does not treat a run of three as solved', () => {
    const { puzzle, solution } = polarGameModule.generate({
      seed: 'polar-run',
      difficulty: 'easy',
    });
    const state = initPlay(puzzle, solution.grid);
    const board = [...solution.grid];
    board[0] = 1;
    board[1] = 1;
    board[2] = 1;
    expect(conflictCells(board, puzzle.size).size).toBeGreaterThan(0);
    expect(isSolved({ ...state, board })).toBe(false);
  });

  it('hint fills one open cell and does not finish a fresh board', () => {
    const { puzzle, solution } = polarGameModule.generate({
      seed: 'polar-hint',
      difficulty: 'easy',
    });
    let state = initPlay(puzzle, solution.grid);
    const empties = state.board.filter((v) => v === 0).length;
    expect(empties).toBeGreaterThan(1);
    const hint = polarGameModule.hint(state);
    expect(hint).not.toBeNull();
    if (!hint || hint.move.type !== 'place') throw new Error('expected place');
    state = applyMove(state, hint.move).state;
    expect(isSolved(state)).toBe(false);
    expect(hintMove(state)).not.toBeNull();
  });

  it('grades difficulty', () => {
    const { puzzle } = polarGameModule.generate({ seed: 'polar-grade', difficulty: 'hard' });
    const score = polarGameModule.gradeDifficulty(puzzle);
    expect(score.score).toBeGreaterThanOrEqual(0);
    expect(['easy', 'medium', 'hard']).toContain(score.band);
  });
});
