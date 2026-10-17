import type { GlyphMark, HardModeBoardHints } from '@encore/game-glyph';
import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import { letterGuessGridClass } from './classes.js';
import { buildLetterGuessRowCells, LetterGuessTileRow } from './tile-row.js';

export type LetterGuessGridProps = {
  readonly boardIdx: number;
  readonly boardCount: number;
  readonly wordLength: number;
  readonly maxGuesses: number;
  readonly guesses: readonly string[];
  readonly draft: string;
  readonly marks: readonly (readonly GlyphMark[])[];
  readonly solved: boolean;
  readonly status: 'playing' | 'won' | 'lost';
  readonly isCold?: boolean;
  readonly isPinned?: boolean;
  readonly pinable?: boolean;
  readonly onTogglePin?: (() => void) | undefined;
  readonly onBoardKeyDown?: ((e: ReactKeyboardEvent<HTMLDivElement>) => void) | undefined;
  readonly hardHints?: HardModeBoardHints | null;
  readonly unmetPresent?: readonly string[];
  readonly answer?: string | null;
  readonly hideBoardMarks?: boolean;
  readonly flippingRow?: number | null;
  readonly tileFlip?: boolean;
  readonly flipStaggerMs?: number;
  readonly assistive?: boolean;
  readonly shaking?: boolean;
};

/** One letter-guess board grid (tiles, hard-mode cues, optional answer reveal). */
export function LetterGuessGrid({
  boardIdx,
  boardCount,
  wordLength,
  maxGuesses,
  guesses,
  draft,
  marks,
  solved,
  status,
  isCold = false,
  isPinned = false,
  pinable = false,
  onTogglePin,
  onBoardKeyDown,
  hardHints = null,
  unmetPresent = [],
  answer = null,
  hideBoardMarks = false,
  flippingRow = null,
  tileFlip = true,
  flipStaggerMs,
  assistive = false,
  shaking = false,
}: LetterGuessGridProps) {
  const labelParts =
    boardCount === 1
      ? ['Letter grid']
      : [
          `Board ${boardIdx + 1} of ${boardCount}`,
          isCold ? 'coldest' : '',
          isPinned ? 'pinned' : '',
          pinable ? 'activate to pin focus' : '',
        ].filter(Boolean);

  return (
    <div
      id={`letter-guess-board-${boardIdx}`}
      className={letterGuessGridClass({
        solved,
        cold: isCold,
        pinned: isPinned,
        pinable,
      })}
      role="group"
      aria-label={labelParts.join(', ')}
      tabIndex={pinable ? 0 : undefined}
      onClick={pinable ? onTogglePin : undefined}
      onKeyDown={pinable ? onBoardKeyDown : undefined}
    >
      {Array.from({ length: maxGuesses }, (_, row) => {
        const submitted = marks[row];
        const isDraft = !submitted && row === guesses.length && status === 'playing';
        const letters = submitted ? (guesses[row] ?? '') : isDraft ? draft : '';
        const flipRow = Boolean(submitted) && flippingRow === row && tileFlip && !hideBoardMarks;
        const cells = buildLetterGuessRowCells({
          wordLength,
          letters,
          submittedMarks: submitted,
          isDraft,
          hideBoardMarks,
          requiredCorrect: isDraft ? hardHints?.requiredCorrect : null,
        });
        return (
          <LetterGuessTileRow
            key={row}
            cells={cells}
            assistive={assistive}
            flip={flipRow}
            shaking={isDraft && shaking}
            {...(flipStaggerMs != null ? { flipStaggerMs } : {})}
          />
        );
      })}
      {unmetPresent.length > 0 ? (
        <p className="glyph-hard-present" aria-label="Required letters still needed">
          {unmetPresent.map((ch, i) => (
            <span key={`${ch}-${i}`} className="glyph-hard-present__letter">
              {ch}
            </span>
          ))}
        </p>
      ) : null}
      {answer ? <p className="glyph-answer">{answer}</p> : null}
    </div>
  );
}
