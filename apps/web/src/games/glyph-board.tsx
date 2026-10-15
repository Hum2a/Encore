import {
  coldBoardIndex,
  effectiveMaxGuesses,
  findHardModeViolation,
  findRevealedViolation,
  glyphDrillHidesBoardMarks,
  hardModeHintsForBoard,
  keyboardKeyStates,
  keyboardPriority,
  mergeRevealedCorrect,
  revealedConstraints,
  unmetPresentLetters,
  type GlyphMove,
  type GlyphPlayState,
  type GlyphPuzzle,
  type KeyboardKeyState,
} from '@encore/game-glyph';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  dismissGlyphDuoTutorial,
  isGlyphDuoTutorialDismissed,
  shouldShowGlyphDuoTutorial,
} from '../lib/game-prefs.js';
import { glyphRejectCopy } from './glyph-copy.js';
import { GlyphDuoTutorial } from './glyph-tutorial.js';
import {
  letterGuessBoardClass,
  LetterGuessBoards,
  LetterGuessGrid,
  LetterGuessKeyboard,
  useLetterGuessKeys,
  useLetterGuessRowFlip,
  useLetterGuessShake,
  useLetterGuessSolvedLive,
  usePinnedBoard,
} from './letter-guess/index.js';
import type { GameBoardProps } from './registry.js';

function withScaffoldKeyboard(
  base: Readonly<Record<string, KeyboardKeyState>>,
  revealed: readonly string[] | undefined,
): Record<string, KeyboardKeyState> {
  if (!revealed?.some(Boolean)) return { ...base };
  const out: Record<string, KeyboardKeyState> = { ...base };
  for (const ch of revealed) {
    if (!ch) continue;
    const cur = out[ch];
    if (cur === 'conflict') continue;
    out[ch] = keyboardPriority(cur, 'correct');
  }
  return out;
}

/** Classic Glyph board - thin wrapper over shared letter-guess chrome (M04). */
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
  const [duoTipOpen, setDuoTipOpen] = useState(false);

  const keys = useMemo(
    () => withScaffoldKeyboard(keyboardKeyStates(s.guesses, s.boards), p.revealed),
    [s.guesses, s.boards, p.revealed],
  );
  const coldIdx = useMemo(() => coldBoardIndex(s), [s]);
  const unlockedConstraints = useMemo(() => revealedConstraints(s), [s]);
  const lost = s.status === 'lost';
  const maxGuesses = effectiveMaxGuesses(s);
  const hideBoardMarks = glyphDrillHidesBoardMarks(s.drill) && s.status === 'playing';
  const answers =
    revealSolution || lost
      ? ((solution as { words?: string[] } | undefined)?.words ?? p.answers)
      : null;
  const hardViolation =
    rejectReason === 'hard'
      ? (findRevealedViolation(s.draft, p.revealed) ??
        (s.hardMode ? findHardModeViolation(s.draft, s.guesses, s.boards) : null))
      : null;
  const rejectText = rejectReason
    ? glyphRejectCopy(rejectReason, p.wordLength, hardViolation)
    : '';
  const inputDisabled = solved || lost;

  const { pinnedBoard, canPin, hasPin, togglePin, onBoardKeyDown } = usePinnedBoard({
    boardCount: p.boardCount,
    boards: s.boards,
    playing: s.status === 'playing',
  });

  const shaking = useLetterGuessShake(shakeToken);
  const flippingRow = useLetterGuessRowFlip({
    guessCount: s.guesses.length,
    wordLength: p.wordLength,
    tileFlip,
  });
  useLetterGuessSolvedLive(liveRef, p.boardCount, s.boards);

  useLetterGuessKeys({
    disabled: inputDisabled,
    onType: (letter) => onMove({ type: 'type', letter } satisfies GlyphMove),
    onSubmit: () => onMove({ type: 'submit' } satisfies GlyphMove),
    onBackspace: () => onMove({ type: 'backspace' } satisfies GlyphMove),
  });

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

  // Reject coaching into the polite live region on shake.
  useEffect(() => {
    if (shakeToken === prevShake.current) return;
    prevShake.current = shakeToken;
    if (shakeToken === 0 || !liveRef.current) return;
    liveRef.current.textContent = glyphRejectCopy(rejectReason, p.wordLength, hardViolation);
  }, [hardViolation, p.wordLength, rejectReason, shakeToken]);

  return (
    <div className={letterGuessBoardClass({ assistive, shaking })}>
      <GlyphDuoTutorial open={duoTipOpen} onDismiss={() => setDuoTipOpen(false)} />
      <p ref={liveRef} className="glyph-live" aria-live="polite" />
      <p className="glyph-reject" role="status">
        {rejectText}
      </p>
      {unlockedConstraints.length > 0 ? (
        <ul className="glyph-constraints" aria-label="Revealed constraints">
          {unlockedConstraints.map((c) => (
            <li key={c.id} className="glyph-constraints__item">
              {c.label}
            </li>
          ))}
        </ul>
      ) : null}
      <LetterGuessBoards boardCount={p.boardCount} hasPin={hasPin}>
        {s.boards.map((board, boardIdx) => {
          const modeHints =
            s.hardMode && !board.solved && s.status === 'playing'
              ? hardModeHintsForBoard(p.wordLength, s.guesses, board)
              : null;
          const hasScaffold = Boolean(p.revealed?.some(Boolean));
          const hardHints =
            !board.solved && s.status === 'playing' && (modeHints || hasScaffold)
              ? {
                  requiredCorrect: mergeRevealedCorrect(
                    p.wordLength,
                    p.revealed,
                    modeHints?.requiredCorrect,
                  ),
                  requiredPresent: modeHints?.requiredPresent ?? {},
                }
              : null;
          const unmetPresent =
            hardHints && s.status === 'playing' && !board.solved
              ? unmetPresentLetters(s.draft, hardHints.requiredPresent)
              : [];
          const pinable = canPin && !board.solved;
          return (
            <LetterGuessGrid
              key={boardIdx}
              boardIdx={boardIdx}
              boardCount={p.boardCount}
              wordLength={p.wordLength}
              maxGuesses={maxGuesses}
              guesses={s.guesses}
              draft={s.draft}
              marks={board.marks}
              solved={board.solved}
              status={s.status}
              isCold={coldIdx === boardIdx}
              isPinned={hasPin && pinnedBoard === boardIdx}
              pinable={pinable}
              onTogglePin={pinable ? () => togglePin(boardIdx) : undefined}
              onBoardKeyDown={pinable ? (e) => onBoardKeyDown(boardIdx, e) : undefined}
              hardHints={hardHints}
              unmetPresent={unmetPresent}
              answer={
                answers?.[boardIdx] && (lost || revealSolution) ? answers[boardIdx] : null
              }
              hideBoardMarks={hideBoardMarks}
              flippingRow={flippingRow}
              tileFlip={tileFlip}
              assistive={assistive}
              shaking={shaking}
            />
          );
        })}
      </LetterGuessBoards>

      <LetterGuessKeyboard
        keyStates={keys}
        disabled={inputDisabled}
        onType={(letter) => onMove({ type: 'type', letter } satisfies GlyphMove)}
        onSubmit={() => onMove({ type: 'submit' } satisfies GlyphMove)}
        onBackspace={() => onMove({ type: 'backspace' } satisfies GlyphMove)}
      />
    </div>
  );
}
