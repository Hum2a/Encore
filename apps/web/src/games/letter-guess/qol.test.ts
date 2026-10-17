import { describe, expect, it } from 'vitest';
import {
  classicLossFrequencyLine,
  duoGuessHelpLine,
  GLYPH_DRILL_BEST_KEY,
  jumpUnsolvedIndex,
  letterGuessFlipTiming,
  lettersThatCanRepeat,
  parseLetterGuessSpeed,
  readDrillBests,
  recordDrillBest,
} from './qol.js';

describe('classic loss frequency hint (GL01)', () => {
  const marks = [['absent', 'present', 'absent', 'absent', 'correct']] as const;

  it('stays hidden during play', () => {
    expect(
      classicLossFrequencyLine({
        boardCount: 1,
        status: 'playing',
        scaffold: false,
        constraint: false,
        guesses: ['SLATE'],
        marks,
      }),
    ).toBeNull();
  });

  it('names common letters that were not placed, after a classic loss', () => {
    expect(
      classicLossFrequencyLine({
        boardCount: 1,
        status: 'lost',
        scaffold: false,
        constraint: false,
        guesses: ['SLATE'],
        marks,
      }),
    ).toBe('Common letters still open: T, A, O, I, N');
  });

  it('skips multi-board and sibling puzzles', () => {
    expect(
      classicLossFrequencyLine({
        boardCount: 2,
        status: 'lost',
        scaffold: false,
        constraint: false,
        guesses: ['SLATE'],
        marks,
      }),
    ).toBeNull();
    expect(
      classicLossFrequencyLine({
        boardCount: 1,
        status: 'lost',
        scaffold: true,
        constraint: false,
        guesses: ['SLATE'],
        marks,
      }),
    ).toBeNull();
  });
});

describe('repeat-letter keys (GL02)', () => {
  it('pips a letter that is in the word and might occur twice', () => {
    const keys = lettersThatCanRepeat(
      ['CRANE'],
      [{ solved: false, marks: [['correct', 'absent', 'absent', 'absent', 'absent']] }],
    );
    expect(keys.has('C')).toBe(true);
    expect(keys.has('R')).toBe(false);
  });

  it('hides the pip once a guess proves the letter occurs once', () => {
    const keys = lettersThatCanRepeat(
      ['CIVIC'],
      [
        {
          solved: false,
          marks: [['correct', 'absent', 'absent', 'absent', 'absent']],
        },
      ],
    );
    expect(keys.has('C')).toBe(false);
  });
});

describe('tile flip timing (GL03)', () => {
  it('zeroes duration under reduced motion', () => {
    expect(letterGuessFlipTiming({ reducedMotion: true, speed: 'turbo' })).toEqual({
      durationMs: 0,
      staggerMs: 0,
    });
  });

  it('shortens duration for fast and turbo speed prefs', () => {
    expect(parseLetterGuessSpeed('fast')).toBe('fast');
    expect(letterGuessFlipTiming({ reducedMotion: false, speed: 'fast' }).durationMs).toBe(225);
    expect(letterGuessFlipTiming({ reducedMotion: false, speed: 'turbo' }).durationMs).toBe(113);
    expect(letterGuessFlipTiming({ reducedMotion: false, speed: 'normal' }).durationMs).toBe(450);
  });
});

describe('duo help line (GL04)', () => {
  it('names the board that gained more from the latest guess', () => {
    expect(
      duoGuessHelpLine([
        { marks: [['correct', 'absent', 'absent', 'absent', 'absent']] },
        { marks: [['absent', 'absent', 'absent', 'absent', 'absent']] },
      ]),
    ).toBe('This guess helped board A more than B');
  });

  it('stays quiet on a tie', () => {
    expect(
      duoGuessHelpLine([
        { marks: [['absent', 'absent', 'absent', 'absent', 'absent']] },
        { marks: [['absent', 'absent', 'absent', 'absent', 'absent']] },
      ]),
    ).toBeNull();
  });
});

describe('hex board jump (GL05)', () => {
  const boards = [{ solved: false }, { solved: true }, { solved: false }, { solved: false }];

  it('wraps to the next and previous unsolved board', () => {
    expect(jumpUnsolvedIndex(boards, 0, 1)).toBe(2);
    expect(jumpUnsolvedIndex(boards, 2, -1)).toBe(0);
    expect(jumpUnsolvedIndex(boards, 3, 1)).toBe(0);
  });
});

describe('drill personal bests (GL11)', () => {
  it('stores the lowest guess count per drill id', () => {
    const memory = new Map<string, string>();
    const storage = {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => {
        memory.set(key, value);
      },
    };
    expect(recordDrillBest('greens-in-3', 3, storage)).toBe(3);
    expect(recordDrillBest('greens-in-3', 4, storage)).toBe(3);
    expect(recordDrillBest('greens-in-3', 2, storage)).toBe(2);
    expect(readDrillBests(storage)).toEqual({ 'greens-in-3': 2 });
    expect(memory.get(GLYPH_DRILL_BEST_KEY)).toContain('greens-in-3');
  });
});
