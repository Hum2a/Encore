import { describe, expect, it } from 'vitest';
import { decode } from './encode.js';
import { isRungWord, letterDistance } from './graph.js';
import { applyMove, initPlay, isSolved } from './play.js';
import { rungGameModule } from './rung-game-module.js';
import { RUNG_WORDS } from './dictionary/words.js';
import { lengthForDifficulty } from './types.js';

const BANDS = ['easy', 'medium', 'hard'] as const;

describe('rungGameModule', () => {
  it('generates deterministic unique ladders', () => {
    const a = rungGameModule.generate({ seed: 'rung-det-1', difficulty: 'easy' });
    const b = rungGameModule.generate({ seed: 'rung-det-1', difficulty: 'easy' });
    expect(a.puzzle).toEqual(b.puzzle);
    expect(a.solution.words).toEqual(b.solution.words);
    expect(rungGameModule.solve(a.puzzle, 2)).toHaveLength(1);
  });

  it('keeps one chain across a spread of seeds and hides middles', () => {
    for (const difficulty of BANDS) {
      for (let i = 0; i < 20; i++) {
        const { puzzle, solution } = rungGameModule.generate({
          seed: `rung-fuzz-${difficulty}-${i}`,
          difficulty,
        });
        expect(puzzle.length).toBe(lengthForDifficulty(difficulty));
        expect(solution.words).toHaveLength(puzzle.length);
        expect(rungGameModule.solve(puzzle, 2)).toEqual([solution]);
        const encoded = rungGameModule.encode(puzzle);
        expect(decode(encoded)).toEqual(puzzle);
        for (let w = 1; w < solution.words.length - 1; w++) {
          expect(encoded).not.toContain(solution.words[w]!);
        }
      }
    }
  });

  it('rejects a non-word and a two-letter change', () => {
    const { puzzle, solution } = rungGameModule.generate({
      seed: 'rung-play',
      difficulty: 'medium',
    });
    let state = initPlay(puzzle, solution.words);
    expect(applyMove(state, { type: 'setWord', index: 1, word: 'ZZZZ' }).reason).toBe('not-word');
    const far = RUNG_WORDS.find((word) => letterDistance(word, puzzle.start) === 2);
    expect(far).toBeTruthy();
    expect(isRungWord(far!)).toBe(true);
    expect(applyMove(state, { type: 'setWord', index: 1, word: far! }).reason).toBe('distance');
    expect(applyMove(state, { type: 'setWord', index: 0, word: solution.words[1]! }).reason).toBe(
      'locked',
    );

    for (let i = 1; i < puzzle.length - 1; i++) {
      state = applyMove(state, { type: 'setWord', index: i, word: solution.words[i]! }).state;
    }
    expect(isSolved(state)).toBe(true);
    expect(isSolved(applyMove(state, { type: 'undo' }).state)).toBe(false);
  });

  it('hint fills one blank rung and leaves a longer ladder unsolved', () => {
    const { puzzle, solution } = rungGameModule.generate({ seed: 'rung-hint', difficulty: 'hard' });
    let state = initPlay(puzzle, solution.words);
    const hint = rungGameModule.hint(state);
    expect(hint?.move.type).toBe('setWord');
    if (!hint || hint.move.type !== 'setWord') return;
    state = applyMove(state, hint.move).state;
    expect(state.words[hint.move.index]).toBe(hint.move.word);
    expect(isSolved(state)).toBe(false);
  });

  it('grades difficulty', () => {
    const { puzzle } = rungGameModule.generate({ seed: 'rung-grade', difficulty: 'medium' });
    const score = rungGameModule.gradeDifficulty(puzzle);
    expect(['easy', 'medium', 'hard']).toContain(score.band);
  });
});
