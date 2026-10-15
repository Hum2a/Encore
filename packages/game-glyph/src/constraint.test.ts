import { describe, expect, it } from 'vitest';
import { makeRng } from '@encore/engine-core';
import { isValidGuess } from './dictionary/lists.js';
import { decode, encode } from './encode.js';
import { glyphConstraintGameModule } from './glyph-game-module.js';
import { applyMove, initPlay, isSolved } from './play.js';
import { isGlyphGameId, isGlyphPresetGameId } from './presets.js';
import { glyphShareGrid, glyphShareIncludesConstraints, glyphScoreLabel } from './share.js';
import {
  GLYPH_CONSTRAINT_GAME_ID,
  GLYPH_CONSTRAINT_MAX_GUESSES,
  generateConstraintPuzzle,
  isGlyphConstraintGameId,
  orderConstraints,
  remainingConstraints,
  revealedConstraints,
  shareOmitsRemainingConstraints,
  trueConstraintsForAnswer,
} from './constraint.js';

function submitGuess(state: ReturnType<typeof initPlay>, word: string) {
  let next = state;
  for (const ch of word) {
    next = applyMove(next, { type: 'type', letter: ch }).state;
  }
  return applyMove(next, { type: 'submit' });
}

function wrongGuess(answer: string): string {
  const pool = ['STARE', 'SLATE', 'CRANE', 'TRACE', 'LEAST', 'AROSE', 'RAISE', 'STEAL', 'ALERT'];
  for (const w of pool) {
    if (w !== answer && isValidGuess(w)) return w;
  }
  throw new Error('No fixture wrong guess');
}

describe('Glyph Constraint', () => {
  it('registers as a sibling gameId (not a ladder preset)', () => {
    expect(glyphConstraintGameModule.id).toBe(GLYPH_CONSTRAINT_GAME_ID);
    expect(glyphConstraintGameModule.displayName).toBe('Glyph Constraint');
    expect(isGlyphConstraintGameId(GLYPH_CONSTRAINT_GAME_ID)).toBe(true);
    expect(isGlyphGameId(GLYPH_CONSTRAINT_GAME_ID)).toBe(true);
    expect(isGlyphPresetGameId(GLYPH_CONSTRAINT_GAME_ID)).toBe(false);
  });

  it('generates deterministically with a seeded constraint order', () => {
    const a = glyphConstraintGameModule.generate({
      seed: 'constraint-det-1',
      difficulty: 'medium',
    });
    const b = glyphConstraintGameModule.generate({
      seed: 'constraint-det-1',
      difficulty: 'medium',
    });
    expect(a.puzzle).toEqual(b.puzzle);
    expect(a.puzzle.constraints).toBeDefined();
    expect(a.puzzle.constraints!.length).toBeGreaterThan(0);
    expect(a.puzzle.maxGuesses).toBe(GLYPH_CONSTRAINT_MAX_GUESSES);
    expect(a.puzzle.boardCount).toBe(1);
    expect(glyphConstraintGameModule.encode(a.puzzle)).toBe(
      glyphConstraintGameModule.encode(b.puzzle),
    );
    expect(decode(encode(a.puzzle))).toEqual(a.puzzle);
  });

  it('trueConstraintsForAnswer only lists facts that hold', () => {
    const crane = trueConstraintsForAnswer('CRANE');
    const ids = new Set(crane.map((c) => c.id));
    expect(ids.has('sc')).toBe(true);
    expect(ids.has('ev')).toBe(true);
    expect(ids.has('nr')).toBe(true);
    expect(ids.has('v:A')).toBe(true);
    expect(ids.has('v:E')).toBe(true);
    expect(ids.has('p:C')).toBe(true);
    expect(ids.has('p:R')).toBe(true);
    expect(ids.has('p:N')).toBe(true);
    expect(ids.has('sv')).toBe(false);
    expect(ids.has('hr')).toBe(false);

    const llama = trueConstraintsForAnswer('LLAMA');
    expect(llama.some((c) => c.id === 'hr')).toBe(true);
    expect(llama.some((c) => c.id === 'nr')).toBe(false);
  });

  it('orderConstraints is seeded (fair-day)', () => {
    const base = trueConstraintsForAnswer('CRANE');
    const a = orderConstraints(makeRng('order-a'), base);
    const b = orderConstraints(makeRng('order-a'), base);
    const c = orderConstraints(makeRng('order-b'), base);
    expect(a).toEqual(b);
    expect(a.map((x) => x.id).join(',')).not.toBe(c.map((x) => x.id).join(','));
  });

  it('reveals one unused true constraint on each unsuccessful submit', () => {
    const { puzzle } = generateConstraintPuzzle({
      seed: 'constraint-reveal-1',
      difficulty: 'easy',
    });
    const answer = puzzle.answers[0]!;
    const wrong = wrongGuess(answer);
    let state = initPlay(puzzle);
    expect(state.revealedConstraintCount).toBe(0);
    expect(revealedConstraints(state)).toEqual([]);

    const first = submitGuess(state, wrong);
    expect(first.valid).toBe(true);
    expect(first.solved).toBe(false);
    state = first.state;
    expect(state.revealedConstraintCount).toBe(1);
    expect(revealedConstraints(state)).toHaveLength(1);
    expect(revealedConstraints(state)[0]).toEqual(puzzle.constraints![0]);
    expect(remainingConstraints(state)[0]).toEqual(puzzle.constraints![1]);

    const second = submitGuess(state, wrong);
    state = second.state;
    expect(state.revealedConstraintCount).toBe(2);
    expect(revealedConstraints(state).map((c) => c.id)).toEqual(
      puzzle.constraints!.slice(0, 2).map((c) => c.id),
    );
  });

  it('does not reveal a constraint on a winning submit', () => {
    const { puzzle } = generateConstraintPuzzle({
      seed: 'constraint-win-1',
      difficulty: 'medium',
    });
    const answer = puzzle.answers[0]!;
    let state = initPlay(puzzle);
    const wrong = wrongGuess(answer);
    state = submitGuess(state, wrong).state;
    expect(state.revealedConstraintCount).toBe(1);

    const win = submitGuess(state, answer);
    expect(win.solved).toBe(true);
    expect(isSolved(win.state)).toBe(true);
    expect(win.state.revealedConstraintCount).toBe(1);
    expect(revealedConstraints(win.state)).toHaveLength(1);
  });

  it('share text helpers never expose remaining constraints', () => {
    const { puzzle } = generateConstraintPuzzle({
      seed: 'constraint-share-1',
      difficulty: 'medium',
    });
    let state = initPlay(puzzle);
    state = submitGuess(state, wrongGuess(puzzle.answers[0]!)).state;
    expect(shareOmitsRemainingConstraints()).toBe(true);
    expect(glyphShareIncludesConstraints(state)).toBe(false);
    const grid = glyphShareGrid(state);
    for (const c of remainingConstraints(state)) {
      expect(grid).not.toContain(c.label);
      expect(grid).not.toContain(c.id);
    }
    for (const c of revealedConstraints(state)) {
      expect(grid).not.toContain(c.label);
    }
    expect(glyphScoreLabel(state)).toMatch(/^\d+\/\d+$|^X\/\d+$/);
  });
});
