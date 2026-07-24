import { describe, expect, it } from 'vitest';
import { decode, encode } from './encode.js';
import { allConflicts, canPlace, hasNote, toCell } from './grid.js';
import { latticeGameModule } from './lattice-game-module.js';
import { applyMove, hintMove, initPlay, isSolved } from './play.js';

describe('latticeGameModule', () => {
  it('generates deterministic unique puzzles', () => {
    const a = latticeGameModule.generate({ seed: 'lattice-det-1', difficulty: 'easy' });
    const b = latticeGameModule.generate({ seed: 'lattice-det-1', difficulty: 'easy' });
    expect(a.puzzle.givens).toEqual(b.puzzle.givens);
    expect(a.solution.grid).toEqual(b.solution.grid);
    expect(latticeGameModule.isUnique(a.puzzle)).toBe(true);
    expect(latticeGameModule.solve(a.puzzle, 2)).toHaveLength(1);
  });

  it('varies by seed and difficulty', () => {
    const easy = latticeGameModule.generate({ seed: 'lattice-a', difficulty: 'easy' });
    const hard = latticeGameModule.generate({ seed: 'lattice-a', difficulty: 'hard' });
    const other = latticeGameModule.generate({ seed: 'lattice-b', difficulty: 'easy' });
    expect(easy.puzzle.givens).not.toEqual(other.puzzle.givens);
    const easyGivens = easy.puzzle.givens.filter((g) => g > 0).length;
    const hardGivens = hard.puzzle.givens.filter((g) => g > 0).length;
    expect(easyGivens).toBeGreaterThanOrEqual(hardGivens);
  });

  it('round-trips encode/decode', () => {
    const { puzzle } = latticeGameModule.generate({ seed: 'enc-1', difficulty: 'medium' });
    expect(decode(encode(puzzle))).toEqual(puzzle);
  });

  it('plays to solution with place/setDigit and undo', () => {
    const { puzzle, solution } = latticeGameModule.generate({
      seed: 'play-1',
      difficulty: 'easy',
    });
    let state = initPlay(puzzle, solution.grid);
    expect(isSolved(state)).toBe(false);

    for (let i = 0; i < 36; i++) {
      if ((state.board[i] ?? 0) > 0) continue;
      state = applyMove(state, { type: 'select', cell: i }).state;
      state = applyMove(state, {
        type: 'setDigit',
        digit: solution.grid[i] as 1 | 2 | 3 | 4 | 5 | 6,
      }).state;
    }
    expect(isSolved(state)).toBe(true);
    expect(latticeGameModule.isSolved(state)).toBe(true);

    const undone = applyMove(state, { type: 'undo' });
    expect(undone.valid).toBe(true);
    expect(isSolved(undone.state)).toBe(false);
  });

  it('supports notes and rejects edits on givens', () => {
    const { puzzle, solution } = latticeGameModule.generate({
      seed: 'notes-1',
      difficulty: 'easy',
    });
    let state = initPlay(puzzle, solution.grid);
    const givenCell = puzzle.givens.findIndex((g) => g > 0);
    const emptyCell = puzzle.givens.findIndex((g) => g === 0);
    expect(givenCell).toBeGreaterThanOrEqual(0);
    expect(emptyCell).toBeGreaterThanOrEqual(0);

    state = applyMove(state, { type: 'select', cell: givenCell }).state;
    expect(applyMove(state, { type: 'setDigit', digit: 1 }).valid).toBe(false);

    state = applyMove(state, { type: 'select', cell: emptyCell }).state;
    state = applyMove(state, { type: 'setNotesMode', on: true }).state;
    state = applyMove(state, { type: 'toggleNote', digit: 3 }).state;
    expect(hasNote(state.notes[emptyCell]!, 3)).toBe(true);
  });

  it('hint places a legal digit', () => {
    const { puzzle, solution } = latticeGameModule.generate({
      seed: 'hint-1',
      difficulty: 'medium',
    });
    let state = initPlay(puzzle, solution.grid);
    const hint = latticeGameModule.hint(state);
    expect(hint).not.toBeNull();
    if (!hint || hint.move.type !== 'place') throw new Error('expected place');
    expect(hint.move.digit).toBe(solution.grid[hint.move.cell]);
    state = applyMove(state, hint.move).state;
    expect(state.board[hint.move.cell]).toBe(hint.move.digit);
    expect(hintMove(state)).not.toBeNull();
  });

  it('detects conflicts', () => {
    const grid = Array.from({ length: 36 }, () => 0);
    grid[toCell(0, 0)] = 1;
    grid[toCell(0, 1)] = 1;
    expect(canPlace(grid, toCell(0, 2), 1)).toBe(false);
    expect(allConflicts(grid).has(toCell(0, 0))).toBe(true);
  });

  it('grades difficulty', () => {
    const { puzzle } = latticeGameModule.generate({ seed: 'grade-1', difficulty: 'hard' });
    const score = latticeGameModule.gradeDifficulty(puzzle);
    expect(score.score).toBeGreaterThanOrEqual(0);
    expect(['easy', 'medium', 'hard']).toContain(score.band);
  });
});
