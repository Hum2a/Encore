import { describe, expect, it } from 'vitest';
import { NEEDLE_BANK, categoriesMatching } from './bank.js';
import { decode } from './encode.js';
import { applyMove, initPlay, isSolved } from './play.js';
import { needleGameModule } from './needle-game-module.js';
import { choiceCount, shownCount } from './types.js';

const BANDS = ['easy', 'medium', 'hard'] as const;

function combinations(items: readonly string[], k: number): string[][] {
  const out: string[][] = [];
  const acc: string[] = [];
  function rec(start: number): void {
    if (acc.length === k) {
      out.push([...acc]);
      return;
    }
    for (let i = start; i < items.length; i++) {
      acc.push(items[i]!);
      rec(i + 1);
      acc.pop();
    }
  }
  rec(0);
  return out;
}

describe('needle bank', () => {
  it('has disjoint six-word categories', () => {
    expect(NEEDLE_BANK.length).toBeGreaterThanOrEqual(60);
    const words: string[] = [];
    const ids = new Set<string>();
    const labels = new Set<string>();
    for (const category of NEEDLE_BANK) {
      expect(category.members).toHaveLength(6);
      expect(ids.has(category.id)).toBe(false);
      expect(labels.has(category.label)).toBe(false);
      ids.add(category.id);
      labels.add(category.label);
      expect(category.id.startsWith('n-')).toBe(true);
      expect(category.label.includes(',') || category.label.includes('|')).toBe(false);
      words.push(...category.members);
    }
    expect(new Set(words).size).toBe(words.length);
  });

  it('gives every published subset exactly one category', () => {
    for (const category of NEEDLE_BANK) {
      for (const size of [3, 4, 5]) {
        for (const subset of combinations(category.members, size)) {
          const matches = categoriesMatching(subset);
          expect(matches.map((m) => m.id)).toEqual([category.id]);
        }
      }
    }
  });
});

describe('needleGameModule', () => {
  it('generates deterministic unique puzzles without leaking the category id', () => {
    for (const difficulty of BANDS) {
      for (let i = 0; i < 20; i++) {
        const a = needleGameModule.generate({ seed: `needle-${difficulty}-${i}`, difficulty });
        const b = needleGameModule.generate({ seed: `needle-${difficulty}-${i}`, difficulty });
        expect(a.puzzle).toEqual(b.puzzle);
        expect(a.solution).toEqual(b.solution);
        expect(a.puzzle.members).toHaveLength(shownCount(difficulty));
        expect(a.puzzle.choices).toHaveLength(choiceCount(difficulty));
        expect(needleGameModule.solve(a.puzzle, 2)).toEqual([a.solution]);
        const encoded = needleGameModule.encode(a.puzzle);
        expect(decode(encoded)).toEqual(a.puzzle);
        expect(encoded.includes(a.solution.categoryId)).toBe(false);
      }
    }
  });

  it('rejects a decoy and accepts the right choice', () => {
    const { puzzle, solution } = needleGameModule.generate({
      seed: 'needle-play',
      difficulty: 'easy',
    });
    const state = initPlay(puzzle, solution.index, solution.categoryId);
    const decoy = puzzle.choices.findIndex((_, i) => i !== solution.index);
    expect(applyMove(state, { type: 'choose', index: decoy }).reason).toBe('decoy');
    expect(isSolved(state)).toBe(false);
    const picked = applyMove(state, { type: 'choose', index: solution.index });
    expect(picked.solved).toBe(true);
    expect(isSolved(applyMove(picked.state, { type: 'undo' }).state)).toBe(false);
  });

  it('hint removes one wrong choice and leaves the puzzle unsolved', () => {
    const { puzzle, solution } = needleGameModule.generate({
      seed: 'needle-hint',
      difficulty: 'hard',
    });
    let state = initPlay(puzzle, solution.index, solution.categoryId);
    const hint = needleGameModule.hint(state);
    expect(hint?.move.type).toBe('eliminate');
    if (!hint || hint.move.type !== 'eliminate') return;
    expect(hint.move.index).not.toBe(solution.index);
    state = applyMove(state, hint.move).state;
    expect(state.eliminated).toContain(hint.move.index);
    expect(isSolved(state)).toBe(false);
    expect(applyMove(state, { type: 'choose', index: hint.move.index }).reason).toBe('eliminated');
  });
});
