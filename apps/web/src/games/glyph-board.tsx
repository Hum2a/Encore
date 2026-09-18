import {
  keyboardMarks,
  type GlyphMark,
  type GlyphMove,
  type GlyphPlayState,
  type GlyphPuzzle,
} from '@encore/game-glyph';
import { useEffect, useMemo, useRef } from 'react';
import type { GameBoardProps } from './registry.js';

const ROWS: readonly (readonly string[])[] = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['ENTER', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'BACK'],
];

function isTypingTarget(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  return el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable;
}

function tileClass(mark: GlyphMark | 'empty' | 'draft', assistive: boolean, flip: boolean): string {
  const base = `glyph-tile glyph-tile--${mark}`;
  const extra = [
    assistive ? 'glyph-tile--assistive' : '',
    flip ? 'glyph-tile--flip' : '',
  ]
    .filter(Boolean)
    .join(' ');
  return extra ? `${base} ${extra}` : base;
}

export function GlyphBoard({
  puzzle,
  playState,
  onMove,
  solved,
  shakeToken = 0,
  assistive = false,
  revealSolution = false,
  solution,
}: GameBoardProps) {
  const p = puzzle as GlyphPuzzle;
  const s = playState as GlyphPlayState;
  const liveRef = useRef<HTMLParagraphElement>(null);
  const prevShake = useRef(shakeToken);

  const keys = useMemo(() => keyboardMarks(s.guesses, s.boards), [s.guesses, s.boards]);
  const lost = s.status === 'lost';
  const answers =
    revealSolution || lost
      ? ((solution as { words?: string[] } | undefined)?.words ?? p.answers)
      : null;

  useEffect(() => {
    if (shakeToken !== prevShake.current) {
      prevShake.current = shakeToken;
      if (liveRef.current) {
        liveRef.current.textContent = 'That guess was not accepted.';
      }
    }
  }, [shakeToken]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (solved || lost || isTypingTarget(e.target)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        onMove({ type: 'submit' } satisfies GlyphMove);
        return;
      }
      if (e.key === 'Backspace') {
        e.preventDefault();
        onMove({ type: 'backspace' } satisfies GlyphMove);
        return;
      }
      if (/^[a-zA-Z]$/.test(e.key)) {
        e.preventDefault();
        onMove({ type: 'type', letter: e.key } satisfies GlyphMove);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lost, onMove, solved]);

  const send = (move: GlyphMove) => {
    onMove(move);
  };

  return (
    <div
      className={`glyph-board${assistive ? ' glyph-board--assistive' : ''}${shakeToken ? ' glyph-board--shake' : ''}`}
    >
      <p ref={liveRef} className="glyph-live" aria-live="polite" />
      <div className={`glyph-boards glyph-boards--${p.boardCount}`}>
        {s.boards.map((board, boardIdx) => (
          <div
            key={boardIdx}
            className={`glyph-grid${board.solved ? ' glyph-grid--solved' : ''}`}
            role="group"
            aria-label={
              p.boardCount === 1 ? 'Letter grid' : `Board ${boardIdx + 1} of ${p.boardCount}`
            }
          >
            {Array.from({ length: p.maxGuesses }, (_, row) => {
              const submitted = board.marks[row];
              const isDraft = !submitted && row === s.guesses.length && s.status === 'playing';
              const letters = submitted
                ? s.guesses[row] ?? ''
                : isDraft
                  ? s.draft
                  : '';
              return (
                <div
                  key={row}
                  className={`glyph-row${isDraft && shakeToken ? ' glyph-row--shake' : ''}`}
                >
                  {Array.from({ length: p.wordLength }, (_, col) => {
                    const ch = letters[col] ?? '';
                    const mark: GlyphMark | 'empty' | 'draft' = submitted
                      ? (submitted[col] ?? 'absent')
                      : ch
                        ? 'draft'
                        : 'empty';
                    return (
                      <span
                        key={col}
                        className={tileClass(mark, assistive, Boolean(submitted))}
                        aria-label={
                          ch
                            ? `${ch}, ${mark === 'draft' ? 'current' : mark}`
                            : 'empty'
                        }
                      >
                        {ch}
                      </span>
                    );
                  })}
                </div>
              );
            })}
            {answers?.[boardIdx] && (lost || revealSolution) ? (
              <p className="glyph-answer">
                {answers[boardIdx]}
              </p>
            ) : null}
          </div>
        ))}
      </div>

      <div className="glyph-keyboard" role="group" aria-label="Letter keyboard">
        {ROWS.map((row, i) => (
          <div key={i} className="glyph-keyboard__row">
            {row.map((key) => {
              if (key === 'ENTER') {
                return (
                  <button
                    key={key}
                    type="button"
                    className="glyph-key glyph-key--wide encore-focus-ring"
                    onClick={() => send({ type: 'submit' })}
                    disabled={solved || lost}
                  >
                    Enter
                  </button>
                );
              }
              if (key === 'BACK') {
                return (
                  <button
                    key={key}
                    type="button"
                    className="glyph-key glyph-key--wide encore-focus-ring"
                    onClick={() => send({ type: 'backspace' })}
                    disabled={solved || lost}
                    aria-label="Backspace"
                  >
                    Back
                  </button>
                );
              }
              const mark = keys[key];
              return (
                <button
                  key={key}
                  type="button"
                  className={`glyph-key${mark ? ` glyph-key--${mark}` : ''} encore-focus-ring`}
                  onClick={() => send({ type: 'type', letter: key })}
                  disabled={solved || lost}
                >
                  {key}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
