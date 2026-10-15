import {
  coldBoardIndex,
  keyboardMarks,
  type GlyphMark,
  type GlyphMove,
  type GlyphPlayState,
  type GlyphPuzzle,
} from '@encore/game-glyph';
import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { glyphRejectCopy } from './glyph-copy.js';
import type { GameBoardProps } from './registry.js';

const ROWS: readonly (readonly string[])[] = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['ENTER', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'BACK'],
];

const SHAKE_MS = 400;
const FLIP_MS = 450;
const FLIP_STAGGER_MS = 80;

function isTypingTarget(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  return el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable;
}

function tileClass(mark: GlyphMark | 'empty' | 'draft', assistive: boolean, flip: boolean): string {
  const base = `glyph-tile glyph-tile--${mark}`;
  const extra = [assistive ? 'glyph-tile--assistive' : '', flip ? 'glyph-tile--flip' : '']
    .filter(Boolean)
    .join(' ');
  return extra ? `${base} ${extra}` : base;
}

function solvedBoardMask(boards: GlyphPlayState['boards']): boolean[] {
  return boards.map((b) => b.solved);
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
  rejectReason = null,
  tileFlip = true,
}: GameBoardProps) {
  const p = puzzle as GlyphPuzzle;
  const s = playState as GlyphPlayState;
  const liveRef = useRef<HTMLParagraphElement>(null);
  const prevShake = useRef(shakeToken);
  const prevGuessCount = useRef(s.guesses.length);
  const prevSolved = useRef(solvedBoardMask(s.boards));
  const [shaking, setShaking] = useState(false);
  const [flippingRow, setFlippingRow] = useState<number | null>(null);

  const keys = useMemo(() => keyboardMarks(s.guesses, s.boards), [s.guesses, s.boards]);
  const coldIdx = useMemo(() => coldBoardIndex(s), [s]);
  const lost = s.status === 'lost';
  const answers =
    revealSolution || lost
      ? ((solution as { words?: string[] } | undefined)?.words ?? p.answers)
      : null;
  const rejectText = rejectReason ? glyphRejectCopy(rejectReason, p.wordLength) : '';

  useEffect(() => {
    if (shakeToken === prevShake.current) return;
    prevShake.current = shakeToken;
    if (shakeToken === 0) return;
    setShaking(true);
    if (liveRef.current) {
      liveRef.current.textContent = glyphRejectCopy(rejectReason, p.wordLength);
    }
    const timer = window.setTimeout(() => setShaking(false), SHAKE_MS);
    return () => window.clearTimeout(timer);
  }, [p.wordLength, rejectReason, shakeToken]);

  useEffect(() => {
    if (s.guesses.length > prevGuessCount.current) {
      const row = s.guesses.length - 1;
      prevGuessCount.current = s.guesses.length;
      if (!tileFlip) {
        setFlippingRow(null);
        return;
      }
      setFlippingRow(row);
      const timer = window.setTimeout(
        () => setFlippingRow(null),
        FLIP_MS + p.wordLength * FLIP_STAGGER_MS,
      );
      return () => window.clearTimeout(timer);
    }
    prevGuessCount.current = s.guesses.length;
    return undefined;
  }, [p.wordLength, s.guesses.length, tileFlip]);

  // U06: announce newly solved boards and remaining count (multi-board only).
  useEffect(() => {
    if (p.boardCount < 2 || !liveRef.current) {
      prevSolved.current = solvedBoardMask(s.boards);
      return;
    }
    const prev = prevSolved.current;
    const next = solvedBoardMask(s.boards);
    const newlySolved: number[] = [];
    for (let i = 0; i < next.length; i++) {
      if (next[i] && !prev[i]) newlySolved.push(i + 1);
    }
    prevSolved.current = next;
    if (newlySolved.length === 0) return;
    const remain = next.filter((ok) => !ok).length;
    const boardPart =
      newlySolved.length === 1
        ? `Board ${newlySolved[0]} solved`
        : `Boards ${newlySolved.join(', ')} solved`;
    const remainPart =
      remain === 0 ? 'All boards clear' : `${remain} remain${remain === 1 ? 's' : ''}`;
    liveRef.current.textContent = `${boardPart}. ${remainPart}.`;
  }, [p.boardCount, s.boards]);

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

  const send = (move: GlyphMove, event?: MouseEvent<HTMLButtonElement>) => {
    onMove(move);
    event?.currentTarget.blur();
  };

  return (
    <div
      className={`glyph-board${assistive ? ' glyph-board--assistive' : ''}${shaking ? ' glyph-board--shake' : ''}`}
    >
      <p ref={liveRef} className="glyph-live" aria-live="polite" />
      <p className="glyph-reject" role="status">
        {rejectText}
      </p>
      <div className={`glyph-boards glyph-boards--${p.boardCount}`}>
        {s.boards.map((board, boardIdx) => {
          const isCold = coldIdx === boardIdx;
          return (
            <div
              key={boardIdx}
              className={`glyph-grid${board.solved ? ' glyph-grid--solved' : ''}${isCold ? ' glyph-grid--cold' : ''}`}
              role="group"
              aria-label={
                p.boardCount === 1
                  ? 'Letter grid'
                  : `Board ${boardIdx + 1} of ${p.boardCount}${isCold ? ', coldest' : ''}`
              }
            >
              {Array.from({ length: p.maxGuesses }, (_, row) => {
                const submitted = board.marks[row];
                const isDraft = !submitted && row === s.guesses.length && s.status === 'playing';
                const letters = submitted ? (s.guesses[row] ?? '') : isDraft ? s.draft : '';
                const flipRow = Boolean(submitted) && flippingRow === row && tileFlip;
                return (
                  <div
                    key={row}
                    className={`glyph-row${isDraft && shaking ? ' glyph-row--shake' : ''}`}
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
                          className={tileClass(mark, assistive, flipRow)}
                          style={
                            flipRow
                              ? { ['--glyph-flip-delay' as string]: `${col * FLIP_STAGGER_MS}ms` }
                              : undefined
                          }
                          aria-label={ch ? `${ch}, ${mark === 'draft' ? 'current' : mark}` : 'empty'}
                        >
                          {ch}
                        </span>
                      );
                    })}
                  </div>
                );
              })}
              {answers?.[boardIdx] && (lost || revealSolution) ? (
                <p className="glyph-answer">{answers[boardIdx]}</p>
              ) : null}
            </div>
          );
        })}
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
                    onClick={(event) => send({ type: 'submit' }, event)}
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
                    onClick={(event) => send({ type: 'backspace' }, event)}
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
                  onClick={(event) => send({ type: 'type', letter: key }, event)}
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
