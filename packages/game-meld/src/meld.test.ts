import { describe, expect, it } from 'vitest';
import { decode, encode } from './encode.js';
import { generatePuzzle } from './generate.js';
import { meldGameModule } from './meld-game-module.js';
import { applyMove, initPlay, isSolved, isStuck, replayMoves } from './play.js';
import { isSolvable, solve } from './solver.js';
import {
  addTile,
  canMergeTiles,
  countTiles,
  legalTargets,
  mergeValue,
  multiplyTile,
  numberTile,
} from './tiles.js';
import {
  GENERATOR_VERSION,
  MELD_SHAPES,
  shapeForDifficulty,
  type MeldCell,
  type MeldPuzzle,
} from './types.js';

const BANDS = ['easy', 'medium', 'hard'] as const;

function board(size: number, cells: readonly MeldCell[]): MeldPuzzle {
  return { version: GENERATOR_VERSION, size, cells };
}

describe('Meld generation', () => {
  it('is deterministic for a seed and difficulty', () => {
    for (const difficulty of BANDS) {
      const a = generatePuzzle({ seed: 'meld-det', difficulty });
      const b = generatePuzzle({ seed: 'meld-det', difficulty });
      expect(a.puzzle).toEqual(b.puzzle);
      expect(a.solution).toEqual(b.solution);
    }
  });

  it('builds the requested shape and always clears', () => {
    for (const difficulty of BANDS) {
      const shape = shapeForDifficulty(difficulty);
      for (let i = 0; i < 25; i++) {
        const { puzzle, solution } = generatePuzzle({
          seed: `meld-fuzz-${difficulty}-${i}`,
          difficulty,
        });
        expect(puzzle.size).toBe(shape.size);
        expect(puzzle.version).toBe(GENERATOR_VERSION);
        expect(countTiles(puzzle.cells)).toBe(shape.tiles);
        for (const cell of puzzle.cells) {
          if (cell) expect(Number.isInteger(cell.value)).toBe(true);
        }
        expect(replayMoves(puzzle, solution.moves)).toBe(true);
        expect(isSolvable(puzzle)).toBe(true);
        expect(solve(puzzle, 1)).toHaveLength(1);
        expect(decode(encode(puzzle))).toEqual(puzzle);
      }
    }
  });

  it('keeps wildcards inside the band budget', () => {
    for (const difficulty of BANDS) {
      const shape = MELD_SHAPES[difficulty];
      for (let i = 0; i < 15; i++) {
        const { puzzle } = generatePuzzle({ seed: `meld-wild-${difficulty}-${i}`, difficulty });
        const wildcards = puzzle.cells.filter((cell) => cell !== null && cell.kind !== 'number');
        expect(wildcards.length).toBeLessThanOrEqual(shape.wildcards);
        if (difficulty === 'easy') expect(wildcards).toHaveLength(0);
      }
    }
  });
});

describe('Meld merge rules', () => {
  it('merges equal numbers and leaves the sum on the destination', () => {
    expect(mergeValue(numberTile(4), numberTile(4))).toEqual(numberTile(8));
    expect(mergeValue(numberTile(4), numberTile(5))).toBeNull();
  });

  it('applies wildcards to any number in either direction', () => {
    expect(mergeValue(addTile(3), numberTile(5))).toEqual(numberTile(8));
    expect(mergeValue(numberTile(5), addTile(3))).toEqual(numberTile(8));
    expect(mergeValue(multiplyTile(2), numberTile(6))).toEqual(numberTile(12));
    expect(mergeValue(numberTile(6), multiplyTile(2))).toEqual(numberTile(12));
    expect(mergeValue(addTile(3), multiplyTile(2))).toBeNull();
  });

  it('requires orthogonal adjacency', () => {
    const cells: MeldCell[] = [
      numberTile(2),
      numberTile(2),
      null,
      numberTile(2),
      numberTile(2),
      null,
      null,
      null,
      null,
    ];
    expect(canMergeTiles(3, cells, 0, 1)).toBe(true);
    expect(canMergeTiles(3, cells, 0, 3)).toBe(true);
    expect(canMergeTiles(3, cells, 0, 4)).toBe(false);
    expect(canMergeTiles(3, cells, 0, 2)).toBe(false);
    expect([...legalTargets(3, cells, 0)].sort()).toEqual([1, 3]);
  });

  it('rejects mismatched, empty, and non-adjacent merges', () => {
    const cells: MeldCell[] = [
      numberTile(2),
      numberTile(4),
      null,
      null,
      numberTile(2),
      null,
      null,
      null,
      null,
    ];
    const state = initPlay(board(3, cells));
    expect(applyMove(state, { type: 'merge', from: 0, to: 1 }).reason).toBe('mismatch');
    expect(applyMove(state, { type: 'merge', from: 0, to: 2 }).reason).toBe('empty');
    expect(applyMove(state, { type: 'merge', from: 0, to: 4 }).reason).toBe('not-adjacent');
    expect(applyMove(state, { type: 'merge', from: 2, to: 1 }).reason).toBe('no-tile');
  });

  it('rejects two wildcards', () => {
    const cells: MeldCell[] = [
      addTile(2),
      multiplyTile(2),
      null,
      null,
      null,
      null,
      null,
      null,
      null,
    ];
    const state = initPlay(board(3, cells));
    expect(applyMove(state, { type: 'merge', from: 0, to: 1 }).reason).toBe('wildcard-pair');
  });
});

describe('Meld play', () => {
  it('clears a generated board with the recorded finish', () => {
    for (const difficulty of BANDS) {
      const { puzzle, solution } = generatePuzzle({ seed: `meld-play-${difficulty}`, difficulty });
      let state = initPlay(puzzle);
      for (const move of solution.moves) {
        const result = applyMove(state, { type: 'merge', from: move.from, to: move.to });
        expect(result.valid).toBe(true);
        state = result.state;
      }
      expect(isSolved(state)).toBe(true);
      expect(countTiles(state.cells)).toBe(1);
    }
  });

  it('undoes and resets a merge', () => {
    const { puzzle, solution } = generatePuzzle({ seed: 'meld-undo', difficulty: 'easy' });
    const first = solution.moves[0]!;
    let state = initPlay(puzzle);
    state = applyMove(state, { type: 'merge', from: first.from, to: first.to }).state;
    expect(state.merges).toBe(1);
    expect(isSolved(state)).toBe(false);
    const undone = applyMove(state, { type: 'undo' });
    expect(undone.valid).toBe(true);
    expect(undone.state.cells).toEqual(puzzle.cells);
    expect(undone.state.merges).toBe(0);
    expect(applyMove(state, { type: 'reset' }).state.cells).toEqual(puzzle.cells);
    expect(applyMove(initPlay(puzzle), { type: 'undo' }).reason).toBe('empty-history');
  });

  it('flags a dead end without failing the attempt', () => {
    const cells: MeldCell[] = [
      numberTile(2),
      numberTile(4),
      null,
      null,
      null,
      null,
      null,
      null,
      null,
    ];
    const state = initPlay(board(3, cells));
    expect(isStuck(state)).toBe(true);
    expect(isSolved(state)).toBe(false);
    expect(meldGameModule.isFailed).toBeUndefined();
  });

  it('hints a legal merge until the board clears', () => {
    for (const difficulty of BANDS) {
      const { puzzle } = generatePuzzle({ seed: `meld-hint-${difficulty}`, difficulty });
      let state = initPlay(puzzle);
      let guard = 0;
      while (!isSolved(state) && guard < 40) {
        const hint = meldGameModule.hint(state);
        expect(hint, `${difficulty} hint ${guard}`).not.toBeNull();
        const result = applyMove(state, hint!.move);
        expect(result.valid).toBe(true);
        state = result.state;
        guard += 1;
      }
      expect(isSolved(state)).toBe(true);
    }
  });
});

describe('Meld module', () => {
  it('grades difficulty by board size', () => {
    for (const difficulty of BANDS) {
      const { puzzle } = generatePuzzle({ seed: `meld-grade-${difficulty}`, difficulty });
      const score = meldGameModule.gradeDifficulty(puzzle);
      expect(score.band).toBe(difficulty);
      expect(score.score).toBeGreaterThan(0);
    }
  });

  it('round-trips encodings and rejects bad input', () => {
    const { puzzle } = generatePuzzle({ seed: 'meld-encode', difficulty: 'medium' });
    const encoded = encode(puzzle);
    expect(encoded.startsWith('M1|4|')).toBe(true);
    expect(decode(encoded)).toEqual(puzzle);
    expect(() => decode('M1|3|1 2')).toThrow();
    expect(() => decode('M9|3|1 2 3 4 5 6 7 8 9')).toThrow();
    expect(() => decode('not-a-puzzle')).toThrow();
  });
});
