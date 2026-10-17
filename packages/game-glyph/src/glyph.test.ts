import { describe, expect, it } from 'vitest';
import { makeRng } from '@encore/engine-core';
import {
  ANSWER_DIVERSITY_THRESHOLD,
  answerDiversityScore,
  improveAnswerChemistry,
  vowelSignature,
} from './answer-chemistry.js';
import {
  ANSWER_DENYLIST,
  ANSWER_WORDS,
  VALIDITY_WORDS,
  answersForDifficulty,
  isValidGuess,
} from './dictionary/lists.js';
import { decode, encode } from './encode.js';
import {
  generateLinkedPuzzle,
  generatePuzzle,
  orderEasyBandOpeners,
  pickAnswers,
} from './generate.js';
import { answersShareLetter, pickLinkedAnswers, sharedLetters } from './linked-answers.js';
import {
  createGlyphModule,
  glyphDuoGameModule,
  glyphGameModule,
  glyphOctoGameModule,
  glyphTrioGameModule,
  GLYPH_MODULES,
} from './glyph-game-module.js';
import {
  findHardModeViolation,
  hardModeHintsForBoard,
  unmetPresentLetters,
  violatesHardMode,
} from './hard-mode.js';
import { keyboardKeyStates, keyboardMarks, markGuess } from './mark.js';
import { validateGlyphOverride } from './override.js';
import {
  effectiveMaxGuesses,
  glyphDrillForcesHardMode,
  glyphDrillHidesBoardMarks,
  parseGlyphDrill,
} from './drills.js';
import { applyMove, initPlay, isFailed, isSolved } from './play.js';
import { GLYPH_GAME_IDS, GLYPH_PRESETS, isGlyphGameId } from './presets.js';
import { boardColdScore, coldBoardIndex, glyphKillerNarrative } from './board-qol.js';
import { guessEfficiency, parGuesses } from './guess-efficiency.js';
import {
  REMAINING_CANDIDATES_DISPLAY_CAP,
  capRemainingCandidates,
  filterRemainingCandidates,
  remainingCandidates,
  wordConsistentWithBoard,
} from './remaining-candidates.js';
import {
  glyphMultiBoardShareLine,
  glyphScoreLabel,
  glyphShareGrid,
  glyphSolveOrder,
  glyphSolveOrderLine,
} from './share.js';
import { GENERATOR_VERSION, type GlyphPuzzle } from './types.js';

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
    expect(keyboardKeyStates(['CRANE'], boards)).toEqual(keyboardMarks(['CRANE'], boards));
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

describe('practice drills (P02)', () => {
  it('parses drill ids and exposes helpers', () => {
    expect(parseGlyphDrill('greens-in-3')).toBe('greens-in-3');
    expect(parseGlyphDrill('hard-only')).toBe('hard-only');
    expect(parseGlyphDrill('keyboard-only')).toBe('keyboard-only');
    expect(parseGlyphDrill('nope')).toBeNull();
    expect(glyphDrillForcesHardMode('hard-only')).toBe(true);
    expect(glyphDrillForcesHardMode('greens-in-3')).toBe(false);
    expect(glyphDrillHidesBoardMarks('keyboard-only')).toBe(true);
    expect(glyphDrillHidesBoardMarks('hard-only')).toBe(false);
  });

  it('configures greens-in-3 and loses after three misses', () => {
    const p = puzzleOf(['CRANE'], { maxGuesses: 6 });
    let state = initPlay(p);
    state = applyMove(state, {
      type: 'configure',
      hardMode: false,
      drill: 'greens-in-3',
    }).state;
    expect(state.drill).toBe('greens-in-3');
    expect(effectiveMaxGuesses(state)).toBe(3);

    for (const word of ['TRACE', 'SLATE', 'PLATE'] as const) {
      for (const ch of word) {
        state = applyMove(state, { type: 'type', letter: ch }).state;
      }
      state = applyMove(state, { type: 'submit' }).state;
    }
    expect(state.status).toBe('lost');
    expect(state.guesses).toHaveLength(3);
  });

  it('hard-only forces hard mode even when configure passes false', () => {
    let state = initPlay(puzzleOf(['CRANE']));
    state = applyMove(state, {
      type: 'configure',
      hardMode: false,
      drill: 'hard-only',
    }).state;
    expect(state.drill).toBe('hard-only');
    expect(state.hardMode).toBe(true);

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

  it('locks drill configure after the first guess', () => {
    let state = initPlay(puzzleOf(['CRANE']));
    for (const ch of 'TRACE') {
      state = applyMove(state, { type: 'type', letter: ch }).state;
    }
    state = applyMove(state, { type: 'submit' }).state;
    const locked = applyMove(state, {
      type: 'configure',
      hardMode: true,
      drill: 'keyboard-only',
    });
    expect(locked.valid).toBe(false);
    expect(locked.reason).toBe('locked');
    expect(locked.state.drill).toBeNull();
  });

  it('stores keyboard-only without changing the guess budget', () => {
    let state = initPlay(puzzleOf(['CRANE']));
    state = applyMove(state, {
      type: 'configure',
      hardMode: false,
      drill: 'keyboard-only',
    }).state;
    expect(state.drill).toBe('keyboard-only');
    expect(effectiveMaxGuesses(state)).toBe(6);
    expect(state.hardMode).toBe(false);
  });
});

describe('modules', () => {
  it('exposes eight distinct preset modules plus Scaffold sibling', () => {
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
    expect(GLYPH_MODULES['glyph-scaffold'].id).toBe('glyph-scaffold');
    expect(isGlyphGameId('glyph-scaffold')).toBe(true);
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

  it(`pins generatorVersion ${GENERATOR_VERSION} on generated puzzles`, () => {
    const { puzzle } = glyphDuoGameModule.generate({ seed: 'glyph-ver', difficulty: 'easy' });
    expect(puzzle.version).toBe(GENERATOR_VERSION);
    expect(glyphDuoGameModule.encode(puzzle).startsWith(`G${GENERATOR_VERSION}|`)).toBe(true);
  });
});

describe('answer chemistry', () => {
  it('scores stacked letter pools below the threshold and complementary pairs above', () => {
    expect(vowelSignature('CRANE')).toBe('AE');
    expect(answerDiversityScore(['FLARE', 'LATER'])).toBeLessThan(ANSWER_DIVERSITY_THRESHOLD);
    expect(answerDiversityScore(['THESE', 'ETHIC'])).toBeLessThan(ANSWER_DIVERSITY_THRESHOLD);
    expect(answerDiversityScore(['CRANE', 'TRACE'])).toBeLessThan(ANSWER_DIVERSITY_THRESHOLD);
    expect(answerDiversityScore(['SPARK', 'BRILL'])).toBeGreaterThanOrEqual(
      ANSWER_DIVERSITY_THRESHOLD,
    );
  });

  it('swaps a later board via RNG when the naive set is poor', () => {
    const rng = makeRng('chem-improve-1');
    const picked = ['FLARE', 'LATER'] as const;
    const remaining = ['CHING', 'WORLD', 'MUSIC', 'ZEBRA'];
    const before = answerDiversityScore(picked);
    const improved = improveAnswerChemistry(rng, picked, remaining);
    expect(improved[0]).toBe('FLARE');
    expect(improved).not.toEqual([...picked]);
    expect(answerDiversityScore(improved)).toBeGreaterThan(before);
    expect(new Set(improved).size).toBe(2);
  });

  it('consumes no extra RNG when diversity is already high', () => {
    const a = makeRng('chem-gate-ok');
    const b = makeRng('chem-gate-ok');
    const picked = ['SPARK', 'BRILL'] as const;
    const remaining = ['AAAAA', 'BBBBB'];
    expect(improveAnswerChemistry(a, picked, remaining)).toEqual([...picked]);
    expect(a.int(0, 1000)).toBe(b.int(0, 1000));
  });

  it('keeps classic picks byte-identical to a plain shuffle slice', () => {
    // D04 reorder is a no-op for count === 1; classic easy secrets unchanged vs v4.
    const seed = 'glyph-chem-classic';
    const fromPick = pickAnswers(makeRng(seed), 'easy', 1);
    const expected = makeRng(seed).shuffle(answersForDifficulty('easy')).slice(0, 1);
    expect(fromPick).toEqual(expected);
  });

  it('is deterministic for multi-board generate', () => {
    const seed = 'glyph-chem-duo-det';
    const a = glyphDuoGameModule.generate({ seed, difficulty: 'medium' });
    const b = glyphDuoGameModule.generate({ seed, difficulty: 'medium' });
    expect(a.puzzle.answers).toEqual(b.puzzle.answers);
    expect(new Set(a.puzzle.answers).size).toBe(2);
    const octoA = glyphOctoGameModule.generate({ seed: 'glyph-chem-octo', difficulty: 'hard' });
    const octoB = glyphOctoGameModule.generate({ seed: 'glyph-chem-octo', difficulty: 'hard' });
    expect(octoA.puzzle.answers).toEqual(octoB.puzzle.answers);
    expect(new Set(octoA.puzzle.answers).size).toBe(8);
  });
});

describe('easy-band opener friendliness (D04)', () => {
  it('orders a set by ascending easy-band index', () => {
    const band = answersForDifficulty('easy');
    const later = band[Math.floor(band.length * 0.7)]!;
    const earlier = band[Math.floor(band.length * 0.2)]!;
    expect(band.indexOf(earlier)).toBeLessThan(band.indexOf(later));
    expect(orderEasyBandOpeners([later, earlier])).toEqual([earlier, later]);
  });

  it('orders easy multi-board picks by band frequency after chemistry', () => {
    const seed = 'glyph-d04-duo-easy';
    const picked = pickAnswers(makeRng(seed), 'easy', 2);
    expect(picked).toHaveLength(2);
    expect(new Set(picked).size).toBe(2);
    const band = answersForDifficulty('easy');
    expect(band.indexOf(picked[0]!)).toBeLessThan(band.indexOf(picked[1]!));
    expect(picked).toEqual(orderEasyBandOpeners(picked));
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

  it('prints scaffold revealed letters as fixed marks in the share grid', () => {
    let state = initPlay(puzzleOf(['CRANE'], { revealed: ['', 'R', '', '', 'E'] }));
    state = submitGuess(state, 'TRACE');
    expect(glyphShareGrid(state)).toBe('⬛R🟩🟨E');
    expect(glyphMultiBoardShareLine(state)).toBeUndefined();
  });

  it('puts board count and guess count on one line for multi-board', () => {
    let state = initPlay(puzzleOf(['CRANE', 'TRACE'], { maxGuesses: 2 }));
    state = submitGuess(state, 'CRANE');
    state = submitGuess(state, 'SLATE');
    expect(state.status).toBe('lost');
    expect(glyphShareGrid(state).split('\n').at(-1)).toBe('2 boards, 2 guesses');
    expect(glyphScoreLabel(state)).toBe('X/2');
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

describe('remainingCandidates', () => {
  const tinyDict = ['CRANE', 'TRACE', 'SLATE', 'PLANE', 'GRAPE', 'BRAKE'] as const;

  it('keeps only words that reproduce every mark row', () => {
    const board = {
      solved: false,
      marks: [markGuess('SLATE', 'CRANE')] as const,
    };
    expect(wordConsistentWithBoard('CRANE', ['SLATE'], board)).toBe(true);
    expect(wordConsistentWithBoard('PLANE', ['SLATE'], board)).toBe(false);
    const pool = filterRemainingCandidates(['SLATE'], board, tinyDict);
    expect(pool).toContain('CRANE');
    expect(pool).not.toContain('PLANE');
    for (const w of pool) {
      expect(markGuess('SLATE', w)).toEqual(board.marks[0]);
    }
  });

  it('returns empty while playing (no mid-run spoilers)', () => {
    let state = initPlay(puzzleOf(['CRANE']));
    state = submitGuess(state, 'SLATE');
    expect(state.status).toBe('playing');
    expect(remainingCandidates(state, { words: tinyDict }).boards).toEqual([]);
    expect(remainingCandidates(state, { afterWin: true, words: tinyDict }).boards).toEqual([]);
  });

  it('lists remaining candidates after a loss', () => {
    let state = initPlay(puzzleOf(['CRANE'], { maxGuesses: 2 }));
    state = submitGuess(state, 'SLATE');
    state = submitGuess(state, 'TRACE');
    expect(state.status).toBe('lost');
    const result = remainingCandidates(state, { words: tinyDict });
    expect(result.boards).toHaveLength(1);
    expect(result.boards[0]!.boardIndex).toBe(0);
    expect(result.boards[0]!.words).toContain('CRANE');
    expect(result.boards[0]!.total).toBe(result.boards[0]!.words.length);
    for (const w of result.boards[0]!.words) {
      expect(markGuess('SLATE', w)).toEqual(state.boards[0]!.marks[0]);
      expect(markGuess('TRACE', w)).toEqual(state.boards[0]!.marks[1]);
    }
  });

  it('omits solved boards on a multi-board loss', () => {
    let state = initPlay(puzzleOf(['CRANE', 'TRACE'], { maxGuesses: 2 }));
    state = submitGuess(state, 'CRANE');
    state = submitGuess(state, 'SLATE');
    expect(state.status).toBe('lost');
    const result = remainingCandidates(state, { words: tinyDict });
    expect(result.boards.map((b) => b.boardIndex)).toEqual([1]);
    expect(result.boards[0]!.words).toContain('TRACE');
  });

  it('stays empty after a win unless afterWin is set', () => {
    let state = initPlay(puzzleOf(['CRANE']));
    state = submitGuess(state, 'CRANE');
    expect(state.status).toBe('won');
    expect(remainingCandidates(state, { words: tinyDict }).boards).toEqual([]);
    const practice = remainingCandidates(state, { afterWin: true, words: tinyDict });
    expect(practice.boards).toHaveLength(1);
    expect(practice.boards[0]!.words).toEqual(['CRANE']);
  });

  it('caps the display list and reports truncation', () => {
    const many = Array.from({ length: REMAINING_CANDIDATES_DISPLAY_CAP + 5 }, (_, i) =>
      `W${String(i).padStart(4, '0')}`.slice(0, 5),
    );
    const capped = capRemainingCandidates(many);
    expect(capped.shown).toHaveLength(REMAINING_CANDIDATES_DISPLAY_CAP);
    expect(capped.truncated).toBe(true);
    expect(capRemainingCandidates(many.slice(0, 3)).truncated).toBe(false);
  });
});

describe('validateGlyphOverride', () => {
  it('accepts unique answer-list words matching board count', () => {
    const result = validateGlyphOverride('glyph-duo', ['CRANE', 'SLATE']);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.answers).toEqual(['CRANE', 'SLATE']);
      expect(result.encoded.startsWith(`G${GENERATOR_VERSION}|5|2|7|2|`)).toBe(true);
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

describe('guess efficiency (M02)', () => {
  it('sets par to boardCount + 3', () => {
    expect(parGuesses(1)).toBe(4);
    expect(parGuesses(2)).toBe(5);
    expect(parGuesses(8)).toBe(11);
  });

  it('labels under / at / over par on wins only', () => {
    expect(
      guessEfficiency({ guessesUsed: 3, boardCount: 1, maxGuesses: 6, won: true })?.label,
    ).toBe('Under par');
    expect(
      guessEfficiency({ guessesUsed: 4, boardCount: 1, maxGuesses: 6, won: true })?.caption,
    ).toBe('4 vs par 4 · At par');
    expect(
      guessEfficiency({ guessesUsed: 7, boardCount: 2, maxGuesses: 7, won: true })?.label,
    ).toBe('Over par');
    expect(
      guessEfficiency({ guessesUsed: 6, boardCount: 1, maxGuesses: 6, won: false }),
    ).toBeUndefined();
  });
});

describe('linked answers (D01)', () => {
  it('reports shared letters across a set', () => {
    expect(sharedLetters(['CRANE', 'TRACE', 'BRACE']).sort()).toEqual(['A', 'C', 'E', 'R'].sort());
    expect(answersShareLetter(['CRANE', 'SLATE'])).toBe(true);
    expect(answersShareLetter(['CRANE', 'FOIST'])).toBe(false);
    expect(answersShareLetter(['CRANE'])).toBe(true);
  });

  it('pickLinkedAnswers forces a shared letter for multi-board', () => {
    for (const seed of ['link-a', 'link-b', 'link-c', 'glyph:practice:tok']) {
      for (const count of [2, 3, 4, 8] as const) {
        const answers = pickLinkedAnswers(makeRng(seed), 'easy', count);
        expect(answers).toHaveLength(count);
        expect(new Set(answers).size).toBe(count);
        expect(answersShareLetter(answers)).toBe(true);
      }
    }
  });

  it('is deterministic for the same seed', () => {
    const a = pickLinkedAnswers(makeRng('stable-link'), 'medium', 3);
    const b = pickLinkedAnswers(makeRng('stable-link'), 'medium', 3);
    expect(a).toEqual(b);
  });

  it('generateLinkedPuzzle differs from default generate without changing module path', () => {
    const opts = { seed: 'glyph:practice:linked-demo', difficulty: 'easy' as const };
    const classic = generatePuzzle(opts, GLYPH_PRESETS.duo);
    const linked = generateLinkedPuzzle(opts, GLYPH_PRESETS.duo);
    expect(answersShareLetter(linked.puzzle.answers)).toBe(true);
    // Module generate stays on classic pickAnswers (may or may not share a letter).
    expect(glyphDuoGameModule.generate(opts).puzzle.answers).toEqual(classic.puzzle.answers);
  });
});
