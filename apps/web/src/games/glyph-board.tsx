import {
  coldBoardIndex,
  effectiveMaxGuesses,
  glyphDrillHidesBoardMarks,
  hardModeHintsForBoard,
  keyboardKeyStates,
  unmetPresentLetters,
  type GlyphMark,
  type GlyphMove,
  type GlyphPlayState,
  type GlyphPuzzle,
  type KeyboardKeyState,
} from '@encore/game-glyph';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent,
} from 'react';
import {
  dismissGlyphDuoTutorial,
  isGlyphDuoTutorialDismissed,
  shouldShowGlyphDuoTutorial,
} from '../lib/game-prefs.js';
import { glyphRejectCopy } from './glyph-copy.js';
import { GlyphDuoTutorial } from './glyph-tutorial.js';
import type { GameBoardProps } from './registry.js';

const ROWS: readonly (readonly string[])[] = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['ENTER', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'BACK'],
];

const SHAKE_MS = 400;
const FLIP_MS = 450;
const FLIP_STAGGER_MS = 80;
const PIN_STORAGE_KEY = 'encore:glyph-pin-board';

function isTypingTarget(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  return el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable;
}

function tileClass(mark: GlyphMark | 'empty' | 'draft' | 'ghost', assistive: boolean, flip: boolean): string {
  const base = `glyph-tile glyph-tile--${mark}`;
  const extra = [assistive ? 'glyph-tile--assistive' : '', flip ? 'glyph-tile--flip' : '']
    .filter(Boolean)
    .join(' ');
  return extra ? `${base} ${extra}` : base;
}

function keyClass(mark: KeyboardKeyState | undefined): string {
  const base = 'glyph-key encore-focus-ring';
  return mark ? `${base} glyph-key--${mark}` : base;
}

function solvedBoardMask(boards: GlyphPlayState['boards']): boolean[] {
  return boards.map((b) => b.solved);
}

function loadPinnedBoardPref(): number | null {
  try {
    const raw = localStorage.getItem(PIN_STORAGE_KEY);
    if (raw == null || raw === '') return null;
    const n = Number(raw);
    return Number.isInteger(n) && n >= 0 ? n : null;
  } catch {
    return null;
  }
}

function savePinnedBoardPref(index: number | null): void {
  try {
    if (index == null) localStorage.removeItem(PIN_STORAGE_KEY);
    else localStorage.setItem(PIN_STORAGE_KEY, String(index));
  } catch {
    /* ignore quota / private mode */
  }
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
  gameId,
}: GameBoardProps) {
  const p = puzzle as GlyphPuzzle;
  const s = playState as GlyphPlayState;
  const liveRef = useRef<HTMLParagraphElement>(null);
  const prevShake = useRef(shakeToken);
  const prevGuessCount = useRef(s.guesses.length);
  const prevSolved = useRef(solvedBoardMask(s.boards));
  const [shaking, setShaking] = useState(false);
  const [flippingRow, setFlippingRow] = useState<number | null>(null);
  const [pinnedBoard, setPinnedBoard] = useState<number | null>(() =>
    p.boardCount >= 6 ? loadPinnedBoardPref() : null,
  );
  // U07: hydrate after mount so SSR / first paint does not flash the tip.
  const [duoTipOpen, setDuoTipOpen] = useState(false);

  const canPin = p.boardCount >= 6 && s.status === 'playing';
  const keys = useMemo(() => keyboardKeyStates(s.guesses, s.boards), [s.guesses, s.boards]);
  const coldIdx = useMemo(() => coldBoardIndex(s), [s]);
  const lost = s.status === 'lost';
  const maxGuesses = effectiveMaxGuesses(s);
  const hideBoardMarks = glyphDrillHidesBoardMarks(s.drill) && s.status === 'playing';
  const answers =
    revealSolution || lost
      ? ((solution as { words?: string[] } | undefined)?.words ?? p.answers)
      : null;
  const rejectText = rejectReason ? glyphRejectCopy(rejectReason, p.wordLength) : '';

  // U07: first-run Duo teach moment (pref-dismissed; never blocks after Got it).
  useEffect(() => {
    const isDuo = gameId === 'glyph-duo' || (gameId == null && p.boardCount === 2);
    if (!isDuo) {
      setDuoTipOpen(false);
      return;
    }
    // First submitted guess counts as dismiss so the tip never returns.
    if (s.guesses.length > 0 && !isGlyphDuoTutorialDismissed()) {
      dismissGlyphDuoTutorial();
      setDuoTipOpen(false);
      return;
    }
    setDuoTipOpen(
      shouldShowGlyphDuoTutorial({
        gameId,
        boardCount: p.boardCount,
        dismissed: isGlyphDuoTutorialDismissed(),
        status: s.status,
        guessCount: s.guesses.length,
      }),
    );
  }, [gameId, p.boardCount, s.guesses.length, s.status]);

  // Drop pin when the focused board solves or leaves the valid range.
  useEffect(() => {
    if (pinnedBoard == null) return;
    const board = s.boards[pinnedBoard];
    if (!board || board.solved || pinnedBoard >= p.boardCount) {
      setPinnedBoard(null);
      savePinnedBoardPref(null);
    }
  }, [p.boardCount, pinnedBoard, s.boards]);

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
    const onKey = (e: globalThis.KeyboardEvent) => {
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

  const togglePin = (boardIdx: number) => {
    if (!canPin || s.boards[boardIdx]?.solved) return;
    setPinnedBoard((prev) => {
      const next = prev === boardIdx ? null : boardIdx;
      savePinnedBoardPref(next);
      return next;
    });
  };

  const onBoardKeyDown = (boardIdx: number, e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (!canPin || s.boards[boardIdx]?.solved) return;
    // Space toggles pin; Enter still submits via the window listener.
    if (e.key === ' ') {
      e.preventDefault();
      e.stopPropagation();
      togglePin(boardIdx);
    }
  };

  const hasPin =
    p.boardCount >= 6 &&
    pinnedBoard != null &&
    pinnedBoard < p.boardCount &&
    !(s.boards[pinnedBoard]?.solved);

  return (
    <div
      className={`glyph-board${assistive ? ' glyph-board--assistive' : ''}${shaking ? ' glyph-board--shake' : ''}`}
    >
      <GlyphDuoTutorial open={duoTipOpen} onDismiss={() => setDuoTipOpen(false)} />
      <p ref={liveRef} className="glyph-live" aria-live="polite" />
      <p className="glyph-reject" role="status">
        {rejectText}
      </p>
      <div
        className={`glyph-boards glyph-boards--${p.boardCount}${hasPin ? ' glyph-boards--has-pin' : ''}`}
      >
        {s.boards.map((board, boardIdx) => {
          const isCold = coldIdx === boardIdx;
          const isPinned = hasPin && pinnedBoard === boardIdx;
          const pinable = canPin && !board.solved;
          const hardHints =
            s.hardMode && !board.solved && s.status === 'playing'
              ? hardModeHintsForBoard(p.wordLength, s.guesses, board)
              : null;
          const unmetPresent =
            hardHints && s.status === 'playing' && !board.solved
              ? unmetPresentLetters(s.draft, hardHints.requiredPresent)
              : [];
          const labelParts =
            p.boardCount === 1
              ? ['Letter grid']
              : [
                  `Board ${boardIdx + 1} of ${p.boardCount}`,
                  isCold ? 'coldest' : '',
                  isPinned ? 'pinned' : '',
                  pinable ? 'activate to pin focus' : '',
                ].filter(Boolean);
          return (
            <div
              key={boardIdx}
              className={`glyph-grid${board.solved ? ' glyph-grid--solved' : ''}${isCold ? ' glyph-grid--cold' : ''}${isPinned ? ' glyph-grid--pinned' : ''}${pinable ? ' glyph-grid--pinable' : ''}`}
              role="group"
              aria-label={labelParts.join(', ')}
              tabIndex={pinable ? 0 : undefined}
              onClick={pinable ? () => togglePin(boardIdx) : undefined}
              onKeyDown={pinable ? (e) => onBoardKeyDown(boardIdx, e) : undefined}
            >
              {Array.from({ length: maxGuesses }, (_, row) => {
                const submitted = board.marks[row];
                const isDraft = !submitted && row === s.guesses.length && s.status === 'playing';
                const letters = submitted ? (s.guesses[row] ?? '') : isDraft ? s.draft : '';
                const flipRow =
                  Boolean(submitted) && flippingRow === row && tileFlip && !hideBoardMarks;
                return (
                  <div
                    key={row}
                    className={`glyph-row${isDraft && shaking ? ' glyph-row--shake' : ''}`}
                  >
                    {Array.from({ length: p.wordLength }, (_, col) => {
                      const ch = letters[col] ?? '';
                      let mark: GlyphMark | 'empty' | 'draft' | 'ghost' = submitted
                        ? hideBoardMarks
                          ? ch
                            ? 'draft'
                            : 'empty'
                          : (submitted[col] ?? 'absent')
                        : ch
                          ? 'draft'
                          : 'empty';
                      let display = ch;
                      if (isDraft && !ch && hardHints?.requiredCorrect[col]) {
                        mark = 'ghost';
                        display = hardHints.requiredCorrect[col]!;
                      }
                      return (
                        <span
                          key={col}
                          className={tileClass(mark, assistive, flipRow)}
                          style={
                            flipRow
                              ? { ['--glyph-flip-delay' as string]: `${col * FLIP_STAGGER_MS}ms` }
                              : undefined
                          }
                          aria-label={
                            display
                              ? `${display}, ${
                                  mark === 'draft'
                                    ? hideBoardMarks && submitted
                                      ? 'guessed'
                                      : 'current'
                                    : mark === 'ghost'
                                      ? 'required'
                                      : mark
                                }`
                              : 'empty'
                          }
                        >
                          {display}
                        </span>
                      );
                    })}
                  </div>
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
                  className={keyClass(mark)}
                  onClick={(event) => send({ type: 'type', letter: key }, event)}
                  disabled={solved || lost}
                  aria-label={mark === 'conflict' ? `${key}, conflict across boards` : undefined}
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
