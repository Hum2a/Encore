import { keyboardKeyStates } from '@encore/game-glyph';
import { describe, expect, it } from 'vitest';
import { glyphHardModeCoach, glyphRejectCopy } from './glyph-copy.js';

describe('glyphRejectCopy', () => {
  it('names the common reject reasons', () => {
    expect(glyphRejectCopy('short', 5)).toBe('Need 5 letters');
    expect(glyphRejectCopy('unknown')).toBe('Not in word list');
    expect(glyphRejectCopy('hard')).toBe('Hard mode: reuse revealed letters');
    expect(glyphRejectCopy(null)).toBe('That guess was not accepted.');
  });

  it('coaches the specific hard-mode letter or slot', () => {
    expect(glyphHardModeCoach({ kind: 'correct', letter: 'C', slot: 1 })).toBe(
      'Hard mode: keep C in slot 1',
    );
    expect(glyphHardModeCoach({ kind: 'present', letter: 'A' })).toBe('Hard mode: reuse A');
    expect(
      glyphRejectCopy('hard', 5, { kind: 'correct', letter: 'C', slot: 1 }),
    ).toBe('Hard mode: keep C in slot 1');
    expect(glyphRejectCopy('hard', 5, { kind: 'present', letter: 'A' })).toBe(
      'Hard mode: reuse A',
    );
  });
});

describe('glyph keyboard conflict wiring', () => {
  it('exposes conflict state for disagreeing unsolved boards', () => {
    const keys = keyboardKeyStates(
      ['CRANE'],
      [
        {
          solved: false,
          marks: [['correct', 'absent', 'absent', 'absent', 'absent']],
        },
        {
          solved: false,
          marks: [['absent', 'absent', 'absent', 'absent', 'absent']],
        },
      ],
    );
    expect(keys.C).toBe('conflict');
  });
});
