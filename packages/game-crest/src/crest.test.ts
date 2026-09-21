import { describe, expect, it } from 'vitest';
import { crestGameModule } from './crest-game-module.js';
import { decode } from './encode.js';
import { applyMove, initPlay, isSolved } from './play.js';
import { conflictCells } from './rules.js';
import { sizeForDifficulty } from './types.js';

const BANDS = ['easy', 'medium', 'hard'] as const;

describe('crestGameModule', () => {
  it('generates deterministic unique puzzles', () => {
    const a = crestGameModule.generate({ seed: 'crest-det-1', difficulty: 'easy' });
    const b = crestGameModule.generate({ seed: 'crest-det-1', difficulty: 'easy' });
    expect(a.puzzle.givens).toEqual(b.puzzle.givens);
    expect(a.solution.grid).toEqual(b.solution.grid);
    expect(crestGameModule.solve(a.puzzle, 2)).toHaveLength(1);
  });

  it('keeps a unique solution across a spread of seeds', () => {
    for (const difficulty of BANDS) {
      for (let i = 0; i < 20; i++) {
        const { puzzle, solution } = crestGameModule.generate({
          seed: `crest-fuzz-${difficulty}-${i}`,
          difficulty,
        });
        expect(puzzle.size).toBe(sizeForDifficulty(difficulty));
        expect(crestGameModule.solve(puzzle, 2)).toEqual([solution]);
        const encoded = crestGameModule.encode(puzzle);
        expect(decode(encoded)).toEqual(puzzle);
        expect(encoded.endsWith(solution.grid.join(''))).toBe(false);
        const empties = solution.grid.filter(
          (v, idx) => v === 1 && puzzle.givens[idx] !== 1,
        ).length;
        expect(empties).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it('rejects edits on givens and does not count attacks as solved', () => {
    const { puzzle, solution } = crestGameModule.generate({
      seed: 'crest-play',
      difficulty: 'medium',
    });
    let state = initPlay(puzzle, solution.grid);
    const given = puzzle.givens.findIndex((g) => g === 1);
    state = applyMove(state, { type: 'select', cell: given }).state;
    expect(applyMove(state, { type: 'toggle' }).reason).toBe('given');

    for (let i = 0; i < puzzle.givens.length; i++) {
      if (solution.grid[i] !== 1 || puzzle.givens[i] === 1) continue;
      state = applyMove(state, { type: 'place', cell: i, value: 1 }).state;
    }
    expect(isSolved(state)).toBe(true);
    const undone = applyMove(state, { type: 'undo' });
    expect(isSolved(undone.state)).toBe(false);

    const attacked = [...solution.grid];
    const extra = attacked.findIndex((v, idx) => v === 0 && puzzle.givens[idx] !== 1);
    attacked[extra] = 1;
    expect(conflictCells(attacked, puzzle.size).size).toBeGreaterThan(0);
    expect(isSolved({ ...state, board: attacked })).toBe(false);
  });

  it('hint places one mark and leaves the board unsolved', () => {
    const { puzzle, solution } = crestGameModule.generate({
      seed: 'crest-hint',
      difficulty: 'hard',
    });
    let state = initPlay(puzzle, solution.grid);
    const hint = crestGameModule.hint(state);
    expect(hint?.move.type).toBe('place');
    if (!hint || hint.move.type !== 'place') return;
    state = applyMove(state, hint.move).state;
    expect(isSolved(state)).toBe(false);
  });

  it('grades difficulty', () => {
    const { puzzle } = crestGameModule.generate({ seed: 'crest-grade', difficulty: 'hard' });
    const score = crestGameModule.gradeDifficulty(puzzle);
    expect(score.score).toBeGreaterThanOrEqual(0);
    expect(['easy', 'medium', 'hard']).toContain(score.band);
  });
});
