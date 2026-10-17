import { useEffect, useRef, useState, type RefObject } from 'react';
import {
  LETTER_GUESS_FLIP_MS,
  LETTER_GUESS_FLIP_STAGGER_MS,
  LETTER_GUESS_SHAKE_MS,
} from './constants.js';
import { letterGuessFlipTiming, parseLetterGuessSpeed, type LetterGuessSpeed } from './qol.js';

/** Shake the draft row when the host bumps `shakeToken`. */
export function useLetterGuessShake(shakeToken: number): boolean {
  const prevShake = useRef(shakeToken);
  const [shaking, setShaking] = useState(false);

  useEffect(() => {
    if (shakeToken === prevShake.current) return;
    prevShake.current = shakeToken;
    if (shakeToken === 0) return;
    setShaking(true);
    const timer = window.setTimeout(() => setShaking(false), LETTER_GUESS_SHAKE_MS);
    return () => window.clearTimeout(timer);
  }, [shakeToken]);

  return shaking;
}

/** Flip animation for the newest submitted row. Duration follows motion and speed. */
export function useLetterGuessRowFlip(opts: {
  guessCount: number;
  wordLength: number;
  tileFlip: boolean;
  durationMs?: number;
  staggerMs?: number;
}): number | null {
  const {
    guessCount,
    wordLength,
    tileFlip,
    durationMs = LETTER_GUESS_FLIP_MS,
    staggerMs = LETTER_GUESS_FLIP_STAGGER_MS,
  } = opts;
  const prevGuessCount = useRef(guessCount);
  const [flippingRow, setFlippingRow] = useState<number | null>(null);

  useEffect(() => {
    if (guessCount > prevGuessCount.current) {
      const row = guessCount - 1;
      prevGuessCount.current = guessCount;
      if (!tileFlip || durationMs <= 0) {
        setFlippingRow(null);
        return;
      }
      setFlippingRow(row);
      const timer = window.setTimeout(
        () => setFlippingRow(null),
        durationMs + wordLength * staggerMs,
      );
      return () => window.clearTimeout(timer);
    }
    prevGuessCount.current = guessCount;
    return undefined;
  }, [durationMs, guessCount, staggerMs, tileFlip, wordLength]);

  return flippingRow;
}

function readSpeedAttr(): LetterGuessSpeed {
  if (typeof document === 'undefined') return 'normal';
  return parseLetterGuessSpeed(document.querySelector('[data-speed]')?.getAttribute('data-speed'));
}

/** Reduced motion shortens the flip to nothing; fast/turbo data-speed scales it. */
export function useLetterGuessFlipTiming(): { durationMs: number; staggerMs: number } {
  const [timing, setTiming] = useState(() =>
    letterGuessFlipTiming({
      reducedMotion: false,
      speed: 'normal',
      durationMs: LETTER_GUESS_FLIP_MS,
      staggerMs: LETTER_GUESS_FLIP_STAGGER_MS,
    }),
  );

  useEffect(() => {
    const media = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const read = () => {
      setTiming(
        letterGuessFlipTiming({
          reducedMotion: media?.matches === true,
          speed: readSpeedAttr(),
          durationMs: LETTER_GUESS_FLIP_MS,
          staggerMs: LETTER_GUESS_FLIP_STAGGER_MS,
        }),
      );
    };
    read();
    media?.addEventListener?.('change', read);
    return () => media?.removeEventListener?.('change', read);
  }, []);

  return timing;
}

function solvedBoardMask(boards: readonly { readonly solved: boolean }[]): boolean[] {
  return boards.map((b) => b.solved);
}

/**
 * U06: announce newly solved boards and remaining count (multi-board only).
 * Writes into an existing polite live region.
 */
export function useLetterGuessSolvedLive(
  liveRef: RefObject<HTMLParagraphElement | null>,
  boardCount: number,
  boards: readonly { readonly solved: boolean }[],
): void {
  const prevSolved = useRef(solvedBoardMask(boards));

  useEffect(() => {
    if (boardCount < 2 || !liveRef.current) {
      prevSolved.current = solvedBoardMask(boards);
      return;
    }
    const prev = prevSolved.current;
    const next = solvedBoardMask(boards);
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
  }, [boardCount, boards, liveRef]);
}
