import { describe, expect, it } from 'vitest';
import {
  letterGuessBoardClass,
  letterGuessBoardsClass,
  letterGuessGridClass,
  letterGuessKeyClass,
  letterGuessTileClass,
} from './classes.js';
import { buildLetterGuessRowCells } from './tile-row.js';

describe('letter-guess chrome classes', () => {
  it('keeps glyph-* class names for shared CSS', () => {
    expect(letterGuessTileClass('correct', false, false)).toBe(
      'glyph-tile glyph-tile--correct',
    );
    expect(letterGuessTileClass('draft', true, true)).toBe(
      'glyph-tile glyph-tile--draft glyph-tile--assistive glyph-tile--flip',
    );
    expect(letterGuessKeyClass('conflict')).toBe(
      'glyph-key encore-focus-ring glyph-key--conflict',
    );
    expect(letterGuessKeyClass(undefined)).toBe('glyph-key encore-focus-ring');
    expect(letterGuessBoardClass({ assistive: true, shaking: true })).toBe(
      'glyph-board glyph-board--assistive glyph-board--shake',
    );
    expect(letterGuessBoardsClass(6, true)).toBe(
      'glyph-boards glyph-boards--6 glyph-boards--has-pin',
    );
    expect(
      letterGuessGridClass({ solved: false, cold: true, pinned: true, pinable: true }),
    ).toBe('glyph-grid glyph-grid--cold glyph-grid--pinned glyph-grid--pinable');
  });

  it('builds hard-mode ghost cells on empty draft slots', () => {
    const cells = buildLetterGuessRowCells({
      wordLength: 5,
      letters: 'A',
      submittedMarks: undefined,
      isDraft: true,
      hideBoardMarks: false,
      requiredCorrect: ['', 'R', '', '', ''],
    });
    expect(cells[0]).toMatchObject({ display: 'A', mark: 'draft' });
    expect(cells[1]).toMatchObject({ display: 'R', mark: 'ghost' });
    expect(cells[2]).toMatchObject({ display: '', mark: 'empty' });
  });

  it('hides submitted marks for keyboard-only drill', () => {
    const cells = buildLetterGuessRowCells({
      wordLength: 5,
      letters: 'CRANE',
      submittedMarks: ['correct', 'absent', 'absent', 'absent', 'absent'],
      isDraft: false,
      hideBoardMarks: true,
    });
    expect(cells.every((c) => c.mark === 'draft')).toBe(true);
    expect(cells[0]?.ariaMark).toBe('guessed');
  });
});
