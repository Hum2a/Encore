import { describe, expect, it } from 'vitest';
import { ANSWER_WORDS, VALIDITY_WORDS, isValidGuess } from './dictionary/lists.js';
import { decode, encode } from './encode.js';
import {
  createGlyphModule,
  glyphDuoGameModule,
  glyphGameModule,
  glyphTrioGameModule,
} from './glyph-game-module.js';
import { violatesHardMode } from './hard-mode.js';
import { markGuess } from './mark.js';
import { applyMove, initPlay, isFailed, isSolved } from './play.js';
import { GLYPH_PRESETS } from './presets.js';
import type { GlyphPuzzle } from './types.js';

function puzzleOf(answers: readonly string[], extra?: Partial<GlyphPuzzle>): GlyphPuzzle {
  return {
    version: 1,
    wordLength: 5,
    boardCount: answers.length,
    maxGuesses: 5 + answers.length,
    answers,
    guessListVersion: 1,
    ...extra,
  };
}

describe('dictionary', () => {
  it('is sorted unique A-Z length 5 with answers inside validity', () => {
    expect(ANSWER_WORDS.length).toBeGreaterThan(400);
    expect(VALIDITY_WORDS.length).toBeGreaterThan(ANSWER_WORDS.length);
    const seen = new Set<string>();
    let prev = '';
    for (const w of ANSWER_WORDS) {
      expect(w).toMatch(/^[A-Z]{5}$/);
      expect(seen.has(w)).toBe(false);
      expect(w >= prev).toBe(true);
      seen.add(w);
      prev = w;
    }
    const valid = new Set(VALIDITY_WORDS);
    for (const w of ANSWER_WORDS) {
      expect(valid.has(w)).toBe(true);
    }
    expect(isValidGuess('SPEED')).toBe(true);
    expect(isValidGuess('XXXXX')).toBe(false);
  });
});

describe('markGuess', () => {
  it('marks SPEED vs ERASE with remaining-count presents', () => {
    expect(markGuess('SPEED', 'ERASE')).toEqual([
      'present',
      'absent',
      'present',
      'present',
      'absent',
    ]);
  });

  it('marks ARRAY vs AORTA', () => {
    expect(markGuess('ARRAY', 'AORTA')).toEqual([
      'correct',
      'absent',
      'correct',
      'present',
      'absent',
    ]);
  });

  it('marks all-correct and all-absent', () => {
    expect(markGuess('CRANE', 'CRANE')).toEqual([
      'correct',
      'correct',
      'correct',
      'correct',
      'correct',
    ]);
    expect(markGuess('GLYPH', 'CRANE')).toEqual([
      'absent',
      'absent',
      'absent',
      'absent',
      'absent',
    ]);
  });
});

describe('hard mode', () => {
  it('requires greens in place and presents somewhere', () => {
    const boards = [
      {
        solved: false,
        marks: [['correct', 'absent', 'present', 'absent', 'absent'] as const],
      },
    ];
    expect(violatesHardMode('CRANE', ['CRANE'], boards)).toBe(false);
    expect(violatesHardMode('PLANE', ['CRANE'], boards)).toBe(true);
    expect(violatesHardMode('CLOTS', ['CRANE'], boards)).toBe(true);
  });
});

describe('play', () => {
  it('rejects short and unknown without consuming a row', () => {
    let state = initPlay(puzzleOf(['CRANE']));
    state = applyMove(state, { type: 'type', letter: 'C' }).state;
    const short = applyMove(state, { type: 'submit' });
    expect(short.valid).toBe(false);
    expect(short.reason).toBe('short');
    expect(short.state.guesses).toHaveLength(0);

    state = initPlay(puzzleOf(['CRANE']));
    for (const ch of 'XXXXX') {
      state = applyMove(state, { type: 'type', letter: ch }).state;
    }
    const unknown = applyMove(state, { type: 'submit' });
    expect(unknown.valid).toBe(false);
    expect(unknown.reason).toBe('unknown');
    expect(unknown.state.guesses).toHaveLength(0);
  });

  it('clears a leftover draft that still matches the last guess', () => {
    let state = initPlay(puzzleOf(['CRANE']));
    for (const ch of 'TRACE') {
      state = applyMove(state, { type: 'type', letter: ch }).state;
    }
    state = applyMove(state, { type: 'submit' }).state;
    expect(state.draft).toBe('');
    state = { ...state, draft: 'TRACE' };
    const next = applyMove(state, { type: 'type', letter: 'S' });
    expect(next.valid).toBe(true);
    expect(next.state.draft).toBe('S');
  });

  it('wins on the matching guess', () => {
    let state = initPlay(puzzleOf(['CRANE']));
    for (const ch of 'CRANE') {
      state = applyMove(state, { type: 'type', letter: ch }).state;
    }
    const result = applyMove(state, { type: 'submit' });
    expect(result.valid).toBe(true);
    expect(result.solved).toBe(true);
    expect(isSolved(result.state)).toBe(true);
    expect(result.state.status).toBe('won');
  });

  it('loses on the last miss', () => {
    const p = puzzleOf(['CRANE'], { maxGuesses: 1 });
    let state = initPlay(p);
    for (const ch of 'TRACE') {
      state = applyMove(state, { type: 'type', letter: ch }).state;
    }
    const result = applyMove(state, { type: 'submit' });
    expect(result.failed).toBe(true);
    expect(isFailed(result.state)).toBe(true);
    expect(result.state.status).toBe('lost');
  });

  it('applies one guess to every unsolved Duo board', () => {
    let state = initPlay(puzzleOf(['CRANE', 'TRACE']));
    for (const ch of 'CRANE') {
      state = applyMove(state, { type: 'type', letter: ch }).state;
    }
    state = applyMove(state, { type: 'submit' }).state;
    expect(state.boards[0]?.solved).toBe(true);
    expect(state.boards[1]?.solved).toBe(false);
    expect(state.boards[0]?.marks).toHaveLength(1);
    expect(state.boards[1]?.marks).toHaveLength(1);

    for (const ch of 'SLATE') {
      state = applyMove(state, { type: 'type', letter: ch }).state;
    }
    state = applyMove(state, { type: 'submit' }).state;
    expect(state.boards[0]?.marks).toHaveLength(1);
    expect(state.boards[1]?.marks).toHaveLength(2);
  });

  it('rejects hard-mode violations', () => {
    let state = initPlay(puzzleOf(['CRANE']));
    state = applyMove(state, { type: 'configure', hardMode: true }).state;
    for (const ch of 'CLONE') {
      state = applyMove(state, { type: 'type', letter: ch }).state;
    }
    state = applyMove(state, { type: 'submit' }).state;
    for (const ch of 'PLATE') {
      state = applyMove(state, { type: 'type', letter: ch }).state;
    }
    const blocked = applyMove(state, { type: 'submit' });
    expect(blocked.valid).toBe(false);
    expect(blocked.reason).toBe('hard');
  });
});

describe('modules', () => {
  it('exposes three distinct preset modules', () => {
    expect(glyphGameModule.id).toBe('glyph');
    expect(glyphDuoGameModule.id).toBe('glyph-duo');
    expect(glyphTrioGameModule.id).toBe('glyph-trio');
    expect(GLYPH_PRESETS.classic.maxGuesses).toBe(6);
    expect(GLYPH_PRESETS.duo.maxGuesses).toBe(7);
    expect(GLYPH_PRESETS.trio.maxGuesses).toBe(8);
    expect(createGlyphModule('classic').displayName).toBe('Glyph');
  });

  it('generates deterministic unique answers', () => {
    const a = glyphGameModule.generate({ seed: 'glyph-det-1', difficulty: 'easy' });
    const b = glyphGameModule.generate({ seed: 'glyph-det-1', difficulty: 'easy' });
    expect(a.puzzle.answers).toEqual(b.puzzle.answers);
    expect(glyphGameModule.encode(a.puzzle)).toBe(glyphGameModule.encode(b.puzzle));
    expect(glyphGameModule.isUnique(a.puzzle)).toBe(true);
    expect(glyphGameModule.solve(a.puzzle, 2)).toHaveLength(1);
    expect(decode(encode(a.puzzle))).toEqual(a.puzzle);
  });

  it('varies by seed, difficulty, and preset', () => {
    const easy = glyphGameModule.generate({ seed: 'glyph-a', difficulty: 'easy' });
    const hard = glyphGameModule.generate({ seed: 'glyph-a', difficulty: 'hard' });
    const other = glyphGameModule.generate({ seed: 'glyph-b', difficulty: 'easy' });
    expect(easy.puzzle.answers).not.toEqual(other.puzzle.answers);
    expect(easy.puzzle.answers).not.toEqual(hard.puzzle.answers);
    const duo = glyphDuoGameModule.generate({ seed: 'glyph-a', difficulty: 'easy' });
    const trio = glyphTrioGameModule.generate({ seed: 'glyph-a', difficulty: 'easy' });
    expect(duo.puzzle.answers).toHaveLength(2);
    expect(trio.puzzle.answers).toHaveLength(3);
    expect(new Set(duo.puzzle.answers).size).toBe(2);
    expect(new Set(trio.puzzle.answers).size).toBe(3);
  });

  it('hint is null', () => {
    const { puzzle } = glyphGameModule.generate({ seed: 'hint', difficulty: 'easy' });
    expect(glyphGameModule.hint(glyphGameModule.init(puzzle))).toBeNull();
  });
});
