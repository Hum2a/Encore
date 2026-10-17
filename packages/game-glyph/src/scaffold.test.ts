import { describe, expect, it } from 'vitest';
import { makeRng } from '@encore/engine-core';
import { VALIDITY_WORDS, isValidGuess } from './dictionary/lists.js';
import { decode, encode } from './encode.js';
import { glyphScaffoldGameModule } from './glyph-game-module.js';
import { applyMove, initPlay, isFailed, isSolved } from './play.js';
import {
  GLYPH_SCAFFOLD_GAME_ID,
  GLYPH_SCAFFOLD_MAX_GUESSES,
  findRevealedViolation,
  generateScaffoldPuzzle,
  isGlyphScaffoldGameId,
  pickRevealedSlots,
  scaffoldRevealCount,
} from './scaffold.js';
import { isGlyphGameId, isGlyphPresetGameId } from './presets.js';

function wrongGuessRespectingRevealed(
  answer: string,
  revealed: readonly string[] | undefined,
): string {
  for (const w of VALIDITY_WORDS) {
    if (w === answer) continue;
    if (!isValidGuess(w)) continue;
    if (!findRevealedViolation(w, revealed)) return w;
  }
  throw new Error('No fixture wrong guess respects revealed locks');
}

describe('Glyph Scaffold', () => {
  it('registers as a sibling gameId (not a ladder preset)', () => {
    expect(glyphScaffoldGameModule.id).toBe(GLYPH_SCAFFOLD_GAME_ID);
    expect(glyphScaffoldGameModule.displayName).toBe('Glyph Scaffold');
    expect(isGlyphScaffoldGameId(GLYPH_SCAFFOLD_GAME_ID)).toBe(true);
    expect(isGlyphGameId(GLYPH_SCAFFOLD_GAME_ID)).toBe(true);
    expect(isGlyphPresetGameId(GLYPH_SCAFFOLD_GAME_ID)).toBe(false);
  });

  it('generates deterministically with revealed letters and maxGuesses 5', () => {
    const a = glyphScaffoldGameModule.generate({ seed: 'scaffold-det-1', difficulty: 'medium' });
    const b = glyphScaffoldGameModule.generate({ seed: 'scaffold-det-1', difficulty: 'medium' });
    expect(a.puzzle).toEqual(b.puzzle);
    expect(glyphScaffoldGameModule.encode(a.puzzle)).toBe(glyphScaffoldGameModule.encode(b.puzzle));
    expect(decode(encode(a.puzzle))).toEqual(a.puzzle);
    expect(a.puzzle.maxGuesses).toBe(GLYPH_SCAFFOLD_MAX_GUESSES);
    expect(a.puzzle.boardCount).toBe(1);
    expect(a.puzzle.revealed).toBeDefined();
    expect(a.puzzle.revealed!).toHaveLength(5);
    const locked = a.puzzle.revealed!.filter(Boolean);
    expect(locked.length).toBe(scaffoldRevealCount('medium'));
    for (let i = 0; i < 5; i++) {
      const ch = a.puzzle.revealed![i]!;
      if (ch) expect(a.puzzle.answers[0]![i]).toBe(ch);
    }
  });

  it('reveals two letters on easy and one on hard', () => {
    const easy = generateScaffoldPuzzle({ seed: 'scaffold-easy', difficulty: 'easy' });
    const hard = generateScaffoldPuzzle({ seed: 'scaffold-hard', difficulty: 'hard' });
    expect(easy.puzzle.revealed!.filter(Boolean)).toHaveLength(2);
    expect(hard.puzzle.revealed!.filter(Boolean)).toHaveLength(1);
  });

  it('pickRevealedSlots is seeded and unique', () => {
    const rng = makeRng('reveal-slots');
    const revealed = pickRevealedSlots(rng, 'CRANE', 2);
    expect(revealed.filter(Boolean)).toHaveLength(2);
    expect(new Set(revealed.map((ch, i) => (ch ? i : -1)).filter((i) => i >= 0)).size).toBe(2);
    for (let i = 0; i < 5; i++) {
      if (revealed[i]) expect(revealed[i]).toBe('CRANE'[i]);
    }
  });

  it('rejects guesses that miss a revealed slot', () => {
    const { puzzle } = glyphScaffoldGameModule.generate({
      seed: 'scaffold-hard-check',
      difficulty: 'medium',
    });
    const slot = puzzle.revealed!.findIndex(Boolean);
    expect(slot).toBeGreaterThanOrEqual(0);
    const need = puzzle.revealed![slot]!;
    // Build a valid-list guess that differs at the revealed slot when possible.
    let state = initPlay(puzzle);
    const wrong = need === 'A' ? 'B' : 'A';
    const draft = puzzle.answers[0]!.split('') as string[];
    draft[slot] = wrong;
    // Force draft via type moves then submit - may be unknown word; use applyMove hard check directly.
    expect(findRevealedViolation(draft.join(''), puzzle.revealed)).toEqual({
      kind: 'correct',
      letter: need,
      slot: slot + 1,
    });
    // Ensure submit path rejects when draft violates revealed (use answer with one letter swapped
    // only if still a validity word - otherwise type the answer after confirming violation helper).
    state = { ...state, draft: draft.join('') };
    const result = applyMove(state, { type: 'submit' });
    // Either unknown (not in list) or hard (revealed miss). Both are rejections.
    expect(result.valid).toBe(false);
    if (result.reason !== 'unknown') {
      expect(result.reason).toBe('hard');
    }
  });

  it('wins when the answer is guessed within the budget', () => {
    const { puzzle } = glyphScaffoldGameModule.generate({
      seed: 'scaffold-win',
      difficulty: 'medium',
    });
    let state = initPlay(puzzle);
    const answer = puzzle.answers[0]!;
    for (const letter of answer) {
      state = applyMove(state, { type: 'type', letter }).state;
    }
    const result = applyMove(state, { type: 'submit' });
    expect(result.valid).toBe(true);
    expect(result.solved).toBe(true);
    expect(isSolved(result.state)).toBe(true);
    expect(result.state.status).toBe('won');
  });

  it('loses after maxGuesses wrong answers', () => {
    const { puzzle } = glyphScaffoldGameModule.generate({
      seed: 'scaffold-lose',
      difficulty: 'medium',
    });
    const wrong = wrongGuessRespectingRevealed(puzzle.answers[0]!, puzzle.revealed);
    let state = initPlay(puzzle);
    for (let g = 0; g < puzzle.maxGuesses; g++) {
      state = { ...state, draft: '' };
      for (const letter of wrong) {
        state = applyMove(state, { type: 'type', letter }).state;
      }
      const result = applyMove(state, { type: 'submit' });
      expect(result.valid).toBe(true);
      state = result.state;
    }
    expect(isFailed(state)).toBe(true);
    expect(state.status).toBe('lost');
    expect(state.guesses).toHaveLength(GLYPH_SCAFFOLD_MAX_GUESSES);
  });
});
