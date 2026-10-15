import { describe, expect, it } from 'vitest';
import { makeRng } from '@encore/engine-core';
import {
  ANSWER_DIVERSITY_THRESHOLD,
  answerDiversityScore,
  improveAnswerChemistry,
  vowelSignature,
} from './answer-chemistry.js';
import { ANSWER_DENYLIST, ANSWER_WORDS, VALIDITY_WORDS, isValidGuess } from './dictionary/lists.js';
import { decode, encode } from './encode.js';
import { pickAnswers } from './generate.js';
import {
  createGlyphModule,
  glyphDuoGameModule,
  glyphGameModule,
  glyphOctoGameModule,
  glyphTrioGameModule,
  GLYPH_MODULES,
} from './glyph-game-module.js';
import { GENERATOR_VERSION } from './types.js';
import {
  findHardModeViolation,
  hardModeHintsForBoard,
  unmetPresentLetters,
  violatesHardMode,
} from './hard-mode.js';
import { keyboardKeyStates, keyboardMarks, markGuess } from './mark.js';
import { validateGlyphOverride } from './override.js';
import { applyMove, initPlay, isFailed, isSolved } from './play.js';
import { GLYPH_GAME_IDS, GLYPH_PRESETS, isGlyphGameId } from './presets.js';
import {
  boardColdScore,
  coldBoardIndex,
  glyphKillerNarrative,
} from './board-qol.js';
import {
  glyphScoreLabel,
  glyphShareGrid,
  glyphSolveOrder,
  glyphSolveOrderLine,
} from './share.js';
import type { GlyphPuzzle } from './types.js';

function submitGuess(state: ReturnType<typeof initPlay>, word: string) {
  let next = state;
  for (const ch of word) {
    next = applyMove(next, { type: 'type', letter: ch }).state;
  }
  return applyMove(next, { type: 'submit' }).state;
}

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
  it('is unique A-Z length 5 with answers inside validity', () => {
    expect(ANSWER_WORDS.length).toBeGreaterThan(2000);
    expect(VALIDITY_WORDS.length).toBeGreaterThanOrEqual(ANSWER_WORDS.length);
    const seen = new Set<string>();
    for (const w of ANSWER_WORDS) {
      expect(w).toMatch(/^[A-Z]{5}$/);
      expect(seen.has(w)).toBe(false);
      seen.add(w);
    }
    const valid = new Set(VALIDITY_WORDS);
    const seenValid = new Set<string>();
    for (const w of VALIDITY_WORDS) {
      expect(w).toMatch(/^[A-Z]{5}$/);
      expect(seenValid.has(w)).toBe(false);
      seenValid.add(w);
    }
    for (const w of ANSWER_WORDS) {
      expect(valid.has(w)).toBe(true);
    }
    expect(isValidGuess('SPEED')).toBe(true);
    expect(isValidGuess('XXXXX')).toBe(false);
  });

  it('hard band has at least 8 answers for Octo', () => {
    const hardStart = Math.floor(ANSWER_WORDS.length * 0.75);
    expect(ANSWER_WORDS.length - hardStart).toBeGreaterThanOrEqual(8);
  });

  it('uses the full dictionary as secrets minus the denylist', () => {
    expect(ANSWER_WORDS).toEqual(VALIDITY_WORDS.filter((w) => !ANSWER_DENYLIST.has(w)));
    const answers = new Set(ANSWER_WORDS);
    for (const slur of ANSWER_DENYLIST) {
      expect(answers.has(slur)).toBe(false);
    }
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
    expect(markGuess('GLYPH', 'CRANE')).toEqual(['absent', 'absent', 'absent', 'absent', 'absent']);
  });
});

describe('keyboardKeyStates (conflict aggregation)', () => {
  it('returns optimistic best marks when boards agree', () => {
    const boards = [
      {
        solved: false,
        marks: [['correct', 'absent', 'present', 'absent', 'absent'] as const],
      },
      {
        solved: false,
        marks: [['correct', 'absent', 'present', 'absent', 'absent'] as const],
      },
    ];
    expect(keyboardKeyStates(['CRANE'], boards).C).toBe('correct');
    expect(keyboardKeyStates(['CRANE'], boards).A).toBe('present');
    expect(keyboardKeyStates(['CRANE'], boards).R).toBe('absent');
    expect(keyboardMarks(['CRANE'], boards).C).toBe('correct');
  });

  it('flags conflict when unsolved boards disagree on a letter', () => {
    // Board 0: C correct; board 1: C absent (different answers).
    const boards = [
      {
        solved: false,
        marks: [['correct', 'absent', 'absent', 'absent', 'absent'] as const],
      },
      {
        solved: false,
        marks: [['absent', 'absent', 'absent', 'absent', 'absent'] as const],
      },
    ];
    const keys = keyboardKeyStates(['CRANE'], boards);
    expect(keys.C).toBe('conflict');
    expect(keys.R).toBe('absent');
  });

  it('flags present vs correct as conflict', () => {
    const boards = [
      {
        solved: false,
        marks: [['correct', 'absent', 'absent', 'absent', 'absent'] as const],
      },
      {
        solved: false,
        marks: [['present', 'absent', 'absent', 'absent', 'absent'] as const],
      },
    ];
    expect(keyboardKeyStates(['CRANE'], boards).C).toBe('conflict');
  });

  it('ignores solved boards when detecting conflict', () => {
    const boards = [
      {
        solved: true,
        marks: [['correct', 'correct', 'correct', 'correct', 'correct'] as const],
      },
      {
        solved: false,
        marks: [['absent', 'absent', 'absent', 'absent', 'absent'] as const],
      },
    ];
    // Only one unsolved board → no conflict; C is absent there.
    expect(keyboardKeyStates(['CRANE'], boards).C).toBe('absent');
  });

  it('falls back to optimistic marks on classic single-board', () => {
    const boards = [
      {
        solved: false,
        marks: [['correct', 'absent', 'present', 'absent', 'absent'] as const],
      },
    ];
    expect(keyboardKeyStates(['CRANE'], boards)).toEqual(
      keyboardMarks(['CRANE'], boards),
    );
  });
});

describe('hard mode', () => {
  const boards = [
    {
      solved: false,
      marks: [['correct', 'absent', 'present', 'absent', 'absent'] as const],
    },
  ];

  it('requires greens in place and presents somewhere', () => {
    expect(violatesHardMode('CRANE', ['CRANE'], boards)).toBe(false);
    expect(violatesHardMode('PLANE', ['CRANE'], boards)).toBe(true);
    expect(violatesHardMode('CLOTS', ['CRANE'], boards)).toBe(true);
  });

  it('reports which correct slot was missed', () => {
    expect(findHardModeViolation('PLANE', ['CRANE'], boards)).toEqual({
      kind: 'correct',
      letter: 'C',
      slot: 1,
    });
  });

  it('reports which present letter must be reused', () => {
    expect(findHardModeViolation('CLOTS', ['CRANE'], boards)).toEqual({
      kind: 'present',
      letter: 'A',
    });
  });

  it('exposes draft ghost hints for unsolved boards', () => {
    const board = boards[0]!;
    expect(hardModeHintsForBoard(5, ['CRANE'], board)).toEqual({
      requiredCorrect: ['C', '', '', '', ''],
      requiredPresent: { A: 1 },
    });
    expect(hardModeHintsForBoard(5, ['CRANE'], { ...board, solved: true })).toBeNull();
    expect(unmetPresentLetters('', { A: 1 })).toEqual(['A']);
    expect(unmetPresentLetters('PLANE', { A: 1 })).toEqual([]);
    expect(unmetPresentLetters('CLOTS', { A: 1 })).toEqual(['A']);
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
  it('exposes eight distinct preset modules', () => {
    expect(GLYPH_GAME_IDS).toEqual([
      'glyph',
      'glyph-duo',
      'glyph-trio',
      'glyph-quad',
      'glyph-quint',
      'glyph-hex',
      'glyph-sept',
      'glyph-octo',
    ]);
    for (const id of GLYPH_GAME_IDS) {
      expect(isGlyphGameId(id)).toBe(true);
      expect(GLYPH_MODULES[id as keyof typeof GLYPH_MODULES].id).toBe(id);
    }
    expect(isGlyphGameId('stitch')).toBe(false);
    expect(glyphGameModule.id).toBe('glyph');
    expect(glyphDuoGameModule.id).toBe('glyph-duo');
    expect(glyphTrioGameModule.id).toBe('glyph-trio');
    expect(GLYPH_PRESETS.classic.maxGuesses).toBe(6);
    expect(GLYPH_PRESETS.duo.maxGuesses).toBe(7);
    expect(GLYPH_PRESETS.trio.maxGuesses).toBe(8);
    expect(GLYPH_PRESETS.octo.boardCount).toBe(8);
    expect(GLYPH_PRESETS.octo.maxGuesses).toBe(13);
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
    const octo = glyphOctoGameModule.generate({ seed: 'glyph-hard-octo', difficulty: 'hard' });
    expect(octo.puzzle.answers).toHaveLength(8);
    expect(new Set(octo.puzzle.answers).size).toBe(8);
  });

  it('hint is null', () => {
    const { puzzle } = glyphGameModule.generate({ seed: 'hint', difficulty: 'easy' });
    expect(glyphGameModule.hint(glyphGameModule.init(puzzle))).toBeNull();
  });
});

describe('share', () => {
  it('omits solve-order on classic single-board wins', () => {
    let state = initPlay(puzzleOf(['CRANE']));
    state = submitGuess(state, 'CRANE');
    expect(state.status).toBe('won');
    expect(glyphSolveOrder(state)).toEqual([]);
    expect(glyphSolveOrderLine(state)).toBeUndefined();
    expect(glyphScoreLabel(state)).toBe('1/6');
    expect(glyphShareGrid(state)).toBe('🟩🟩🟩🟩🟩');
  });

  it('reports multi-board solve order as 1-based indices', () => {
    let state = initPlay(puzzleOf(['CRANE', 'TRACE', 'SLATE']));
    state = submitGuess(state, 'TRACE');
    state = submitGuess(state, 'CRANE');
    state = submitGuess(state, 'SLATE');
    expect(state.status).toBe('won');
    expect(glyphSolveOrder(state)).toEqual([2, 1, 3]);
    expect(glyphSolveOrderLine(state)).toBe('solved 2-1-3');
  });

  it('on loss, lists only boards solved before the loss', () => {
    let state = initPlay(puzzleOf(['CRANE', 'TRACE'], { maxGuesses: 2 }));
    state = submitGuess(state, 'CRANE');
    state = submitGuess(state, 'SLATE');
    expect(state.status).toBe('lost');
    expect(state.boards[0]?.solved).toBe(true);
    expect(state.boards[1]?.solved).toBe(false);
    expect(glyphSolveOrder(state)).toEqual([1]);
    expect(glyphSolveOrderLine(state)).toBe('solved 1');
  });

  it('omits solve-order on loss when no board was solved', () => {
    let state = initPlay(puzzleOf(['CRANE', 'TRACE'], { maxGuesses: 1 }));
    state = submitGuess(state, 'SLATE');
    expect(state.status).toBe('lost');
    expect(glyphSolveOrder(state)).toEqual([]);
    expect(glyphSolveOrderLine(state)).toBeUndefined();
  });
});

describe('board QoL (cold + killer)', () => {
  it('scores unique greens and unknown columns', () => {
    const board = {
      solved: false,
      marks: [
        ['correct', 'absent', 'present', 'absent', 'absent'],
        ['correct', 'absent', 'absent', 'absent', 'absent'],
      ] as const,
    };
    expect(boardColdScore(board, 5)).toEqual({ greens: 1, unknown: 3 });
  });

  it('returns null cold cue on classic single-board', () => {
    let state = initPlay(puzzleOf(['CRANE']));
    state = submitGuess(state, 'SLATE');
    expect(coldBoardIndex(state)).toBeNull();
    expect(glyphKillerNarrative(state)).toBeUndefined();
  });

  it('marks the unsolved board with fewest greens as cold', () => {
    let state = initPlay(puzzleOf(['CRANE', 'SLATE']));
    // CRANE greens board 0 heavily; board 1 stays colder.
    state = submitGuess(state, 'CRANE');
    expect(state.boards[0]?.solved).toBe(true);
    expect(coldBoardIndex(state)).toBe(1);
  });

  it('tie-breaks cold boards by most unknown, then lowest index', () => {
    let state = initPlay(puzzleOf(['CRANE', 'SLATE', 'TRACE']));
    expect(coldBoardIndex(state)).toBe(0);
    // Absent-heavy opener: still 0 greens on all three → lowest index.
    state = submitGuess(state, 'POUDU');
    expect(state.boards.every((b) => !b.solved)).toBe(true);
    expect(coldBoardIndex(state)).toBe(0);
  });

  it('names the slowest board on a multi-board win', () => {
    let state = initPlay(puzzleOf(['CRANE', 'TRACE']));
    state = submitGuess(state, 'CRANE');
    state = submitGuess(state, 'TRACE');
    expect(state.status).toBe('won');
    expect(glyphKillerNarrative(state)).toBe('Board 2 took the longest');
  });

  it('names a still-open board on a multi-board loss', () => {
    let state = initPlay(puzzleOf(['CRANE', 'TRACE'], { maxGuesses: 2 }));
    state = submitGuess(state, 'CRANE');
    state = submitGuess(state, 'SLATE');
    expect(state.status).toBe('lost');
    expect(glyphKillerNarrative(state)).toBe('Board 2 was still open');
  });
});

describe('validateGlyphOverride', () => {
  it('accepts unique answer-list words matching board count', () => {
    const result = validateGlyphOverride('glyph-duo', ['CRANE', 'SLATE']);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.answers).toEqual(['CRANE', 'SLATE']);
      expect(result.encoded.startsWith('G4|5|2|7|2|')).toBe(true);
    }
  });

  it('rejects count, duplicates, and unknown words', () => {
    expect(validateGlyphOverride('glyph', ['CRANE', 'SLATE']).ok).toBe(false);
    expect(validateGlyphOverride('glyph-duo', ['CRANE', 'CRANE']).code).toBe('unique');
    expect(validateGlyphOverride('glyph', ['XXXXX']).code).toBe('unknown');
  });

  it('requires confirm for denylisted words', () => {
    const blockedWord = VALIDITY_WORDS.find((w) => !ANSWER_WORDS.includes(w));
    expect(blockedWord).toBeTruthy();
    const blocked = validateGlyphOverride('glyph', [blockedWord!]);
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) expect(blocked.code).toBe('not-answer');
    const forced = validateGlyphOverride('glyph', [blockedWord!], { allowValidityOnly: true });
    expect(forced.ok).toBe(true);
  });
});
