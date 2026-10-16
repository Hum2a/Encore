import type { GlyphMark } from '@encore/game-glyph';
import { letterGuessTileClass, type LetterGuessTileMark } from './classes.js';
import { LETTER_GUESS_FLIP_STAGGER_MS } from './constants.js';

export type LetterGuessCell = {
  readonly display: string;
  readonly mark: LetterGuessTileMark;
  /** Aria mark label override (e.g. keyboard-only drill shows "guessed"). */
  readonly ariaMark?: string | undefined;
};

export type LetterGuessTileRowProps = {
  readonly cells: readonly LetterGuessCell[];
  readonly assistive?: boolean;
  readonly flip?: boolean;
  readonly shaking?: boolean;
  readonly flipStaggerMs?: number;
};

/** One guess row of letter tiles. */
export function LetterGuessTileRow({
  cells,
  assistive = false,
  flip = false,
  shaking = false,
  flipStaggerMs = LETTER_GUESS_FLIP_STAGGER_MS,
}: LetterGuessTileRowProps) {
  return (
    <div className={`glyph-row${shaking ? ' glyph-row--shake' : ''}`}>
      {cells.map((cell, col) => (
        <span
          key={col}
          className={letterGuessTileClass(cell.mark, assistive, flip)}
          style={
            flip
              ? { ['--glyph-flip-delay' as string]: `${col * flipStaggerMs}ms` }
              : undefined
          }
          aria-label={
            cell.display
              ? `${cell.display}, ${
                  cell.ariaMark ??
                  (cell.mark === 'draft'
                    ? 'current'
                    : cell.mark === 'ghost'
                      ? 'required'
                      : cell.mark)
                }`
              : 'empty'
          }
        >
          {cell.display}
        </span>
      ))}
    </div>
  );
}

/** Build draft / submitted cells for one row (hard-mode ghosts + keyboard-only). */
export function buildLetterGuessRowCells(opts: {
  wordLength: number;
  letters: string;
  submittedMarks: readonly GlyphMark[] | undefined;
  isDraft: boolean;
  hideBoardMarks: boolean;
  requiredCorrect?: readonly string[] | null | undefined;
}): LetterGuessCell[] {
  const {
    wordLength,
    letters,
    submittedMarks,
    isDraft,
    hideBoardMarks,
    requiredCorrect,
  } = opts;

  return Array.from({ length: wordLength }, (_, col) => {
    const ch = letters[col] ?? '';
    let mark: LetterGuessTileMark = submittedMarks
      ? hideBoardMarks
        ? ch
          ? 'draft'
          : 'empty'
        : (submittedMarks[col] ?? 'absent')
      : ch
        ? 'draft'
        : 'empty';
    let display = ch;
    if (isDraft && !ch && requiredCorrect?.[col]) {
      mark = 'ghost';
      display = requiredCorrect[col]!;
    }
    const ariaMark =
      mark === 'draft' && hideBoardMarks && submittedMarks
        ? 'guessed'
        : undefined;
    return { display, mark, ariaMark };
  });
}
