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
  CONSTRAINT_GLOSSARY,
  classicLossFrequencyLine,
  duoGuessHelpLine,
  letterGuessBoardClass,
  LetterGuessBoards,
  LetterGuessGrid,
  LetterGuessKeyboard,
  lettersThatCanRepeat,
  readDrillBests,
  recordDrillBest,
  useLetterGuessFlipTiming,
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
  const [freqOpen, setFreqOpen] = useState(false);
  const [dismissedConstraintId, setDismissedConstraintId] = useState<string | null>(null);
  const [drillBest, setDrillBest] = useState<number | null>(null);

  const repeatLetters = useMemo(
    () => lettersThatCanRepeat(s.guesses, s.boards),
    [s.guesses, s.boards],
  );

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
  const rejectText = rejectReason ? glyphRejectCopy(rejectReason, p.wordLength, hardViolation) : '';
  const inputDisabled = solved || lost;

  const { pinnedBoard, canPin, hasPin, togglePin, jumpBoard, onBoardKeyDown } = usePinnedBoard({
    boardCount: p.boardCount,
    boards: s.boards,
    playing: s.status === 'playing',
  });

  const flipTiming = useLetterGuessFlipTiming();
  const shaking = useLetterGuessShake(shakeToken);
  const flippingRow = useLetterGuessRowFlip({
    guessCount: s.guesses.length,
    wordLength: p.wordLength,
    tileFlip,
    durationMs: flipTiming.durationMs,
    staggerMs: flipTiming.staggerMs,
  });
  useLetterGuessSolvedLive(liveRef, p.boardCount, s.boards);

  useLetterGuessKeys({
    disabled: inputDisabled,
    onType: (letter) => onMove({ type: 'type', letter } satisfies GlyphMove),
    onSubmit: () => onMove({ type: 'submit' } satisfies GlyphMove),
    onBackspace: () => onMove({ type: 'backspace' } satisfies GlyphMove),
    onPrevBoard: p.boardCount >= 6 ? () => jumpBoard(-1) : undefined,
    onNextBoard: p.boardCount >= 6 ? () => jumpBoard(1) : undefined,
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

  const frequencyLine = classicLossFrequencyLine({
    boardCount: p.boardCount,
    status: s.status,
    scaffold: Boolean(p.revealed?.some(Boolean)),
    constraint: Boolean(p.constraints?.length),
    guesses: s.guesses,
    marks: s.boards[0]?.marks,
  });
  const duoLine = p.boardCount === 2 ? duoGuessHelpLine(s.boards) : null;
  const latestConstraint = unlockedConstraints[unlockedConstraints.length - 1];
  const showConstraintChip =
    latestConstraint != null && dismissedConstraintId !== latestConstraint.id;
  const listedConstraints = showConstraintChip
    ? unlockedConstraints.slice(0, -1)
    : unlockedConstraints;

  useEffect(() => {
    if (!lost) setFreqOpen(false);
  }, [lost]);

  useEffect(() => {
    if (!s.drill) {
      setDrillBest(null);
      return;
    }
    if (s.status === 'won') recordDrillBest(s.drill, s.guesses.length);
    setDrillBest(readDrillBests()[s.drill] ?? null);
  }, [s.drill, s.guesses.length, s.status]);

  // Player theme note lives on the shell. Truncation is CSS; the title is the tooltip.
  useEffect(() => {
    const apply = () => {
      document.querySelectorAll('.glyph-theme-eyebrow').forEach((node) => {
        if (!(node instanceof HTMLElement)) return;
        const text = node.textContent?.trim() ?? '';
        if (text) node.title = text;
      });
    };
    apply();
    const root = document.body;
    if (!root) return;
    const obs = new MutationObserver(apply);
    obs.observe(root, { subtree: true, childList: true, characterData: true });
    return () => obs.disconnect();
  }, []);

  return (
    <div
      className={letterGuessBoardClass({ assistive, shaking })}
      style={{ ['--glyph-flip-ms' as string]: `${flipTiming.durationMs}ms` }}
    >
      <GlyphDuoTutorial open={duoTipOpen} onDismiss={() => setDuoTipOpen(false)} />
      <p ref={liveRef} className="glyph-live" aria-live="polite" />
      <p className="glyph-reject" role="status">
        {rejectText}
      </p>
      {showConstraintChip && latestConstraint ? (
        <p className="glyph-constraint-chip" role="status">
          <span>{latestConstraint.label}</span>
          <button
            type="button"
            className="glyph-constraint-chip__dismiss encore-focus-ring"
            onClick={() => setDismissedConstraintId(latestConstraint.id)}
          >
            Dismiss
          </button>
        </p>
      ) : null}
      {listedConstraints.length > 0 ? (
        <ul className="glyph-constraints" aria-label="Revealed constraints">
          {listedConstraints.map((c) => (
            <li key={c.id} className="glyph-constraints__item">
              {c.label}
            </li>
          ))}
        </ul>
      ) : null}
      {p.constraints?.length ? (
        <details className="glyph-rules-card">
          <summary>Rules</summary>
          <p>Each miss reveals one true fact about the answer. The chip shows the latest.</p>
          <ul aria-label="Constraint types">
            {CONSTRAINT_GLOSSARY.map((item) => (
              <li key={item.kind}>{item.text}</li>
            ))}
          </ul>
        </details>
      ) : null}
      {duoLine ? (
        <p className="glyph-qol-note" role="status">
          {duoLine}
        </p>
      ) : null}
      {s.drill ? (
        <p className="glyph-qol-note">
          {drillBest != null ? `Personal best: ${drillBest} guesses` : 'Personal best: none yet'}
        </p>
      ) : null}
      {frequencyLine ? (
        <div className="glyph-qol-row">
          <button
            type="button"
            className="glyph-qol-chip encore-focus-ring"
            aria-expanded={freqOpen}
            onClick={() => setFreqOpen((open) => !open)}
          >
            Letter frequency
          </button>
          {freqOpen ? <p className="glyph-qol-note">{frequencyLine}</p> : null}
        </div>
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
              answer={answers?.[boardIdx] && (lost || revealSolution) ? answers[boardIdx] : null}
              hideBoardMarks={hideBoardMarks}
              flippingRow={flippingRow}
              tileFlip={tileFlip}
              flipStaggerMs={flipTiming.staggerMs}
              assistive={assistive}
              shaking={shaking}
            />
          );
        })}
      </LetterGuessBoards>

      <LetterGuessKeyboard
        keyStates={keys}
        repeatLetters={repeatLetters}
        disabled={inputDisabled}
        onType={(letter) => onMove({ type: 'type', letter } satisfies GlyphMove)}
        onSubmit={() => onMove({ type: 'submit' } satisfies GlyphMove)}
        onBackspace={() => onMove({ type: 'backspace' } satisfies GlyphMove)}
      />
    </div>
  );
}
