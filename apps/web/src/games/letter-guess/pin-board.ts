import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { LETTER_GUESS_PIN_MIN_BOARDS, LETTER_GUESS_PIN_STORAGE_KEY } from './constants.js';
import { jumpUnsolvedIndex } from './qol.js';

export function loadPinnedBoardPref(
  storageKey: string = LETTER_GUESS_PIN_STORAGE_KEY,
): number | null {
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw == null || raw === '') return null;
    const n = Number(raw);
    return Number.isInteger(n) && n >= 0 ? n : null;
  } catch {
    return null;
  }
}

export function savePinnedBoardPref(
  index: number | null,
  storageKey: string = LETTER_GUESS_PIN_STORAGE_KEY,
): void {
  try {
    if (index == null) localStorage.removeItem(storageKey);
    else localStorage.setItem(storageKey, String(index));
  } catch {
    /* ignore quota / private mode */
  }
}

export type UsePinnedBoardOpts = {
  readonly boardCount: number;
  readonly boards: readonly { readonly solved: boolean }[];
  readonly playing: boolean;
  /** Pref key; defaults to Glyph family pin key. */
  readonly storageKey?: string;
};

export type UsePinnedBoardResult = {
  readonly pinnedBoard: number | null;
  readonly canPin: boolean;
  readonly hasPin: boolean;
  readonly togglePin: (boardIdx: number) => void;
  readonly jumpBoard: (direction: 1 | -1) => void;
  readonly onBoardKeyDown: (boardIdx: number, e: ReactKeyboardEvent<HTMLDivElement>) => void;
};

/** Hex+ pin focus: click/Space toggles; cleared when the board solves. */
export function usePinnedBoard({
  boardCount,
  boards,
  playing,
  storageKey = LETTER_GUESS_PIN_STORAGE_KEY,
}: UsePinnedBoardOpts): UsePinnedBoardResult {
  const [pinnedBoard, setPinnedBoard] = useState<number | null>(() =>
    boardCount >= LETTER_GUESS_PIN_MIN_BOARDS ? loadPinnedBoardPref(storageKey) : null,
  );

  const canPin = boardCount >= LETTER_GUESS_PIN_MIN_BOARDS && playing;
  const jumpCursor = useRef<number | null>(null);

  useEffect(() => {
    if (pinnedBoard == null) return;
    const board = boards[pinnedBoard];
    if (!board || board.solved || pinnedBoard >= boardCount) {
      setPinnedBoard(null);
      savePinnedBoardPref(null, storageKey);
    }
  }, [boardCount, boards, pinnedBoard, storageKey]);

  const hasPin =
    boardCount >= LETTER_GUESS_PIN_MIN_BOARDS &&
    pinnedBoard != null &&
    pinnedBoard < boardCount &&
    !boards[pinnedBoard]?.solved;

  const togglePin = (boardIdx: number) => {
    if (!canPin || boards[boardIdx]?.solved) return;
    setPinnedBoard((prev) => {
      const next = prev === boardIdx ? null : boardIdx;
      savePinnedBoardPref(next, storageKey);
      return next;
    });
  };

  const jumpBoard = (direction: 1 | -1) => {
    if (boardCount < LETTER_GUESS_PIN_MIN_BOARDS || !playing) return;
    const current = hasPin ? pinnedBoard : jumpCursor.current;
    const next = jumpUnsolvedIndex(boards, current, direction);
    if (next == null) return;
    jumpCursor.current = next;
    if (hasPin && canPin && !boards[next]?.solved) {
      setPinnedBoard(next);
      savePinnedBoardPref(next, storageKey);
    }
    const el = document.getElementById(`letter-guess-board-${next}`);
    el?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };

  useEffect(() => {
    if (!hasPin || pinnedBoard == null) return;
    const vv = window.visualViewport;
    if (!vv) return;
    const onResize = () => {
      document
        .getElementById(`letter-guess-board-${pinnedBoard}`)
        ?.scrollIntoView({ block: 'center', inline: 'nearest' });
    };
    vv.addEventListener('resize', onResize);
    return () => vv.removeEventListener('resize', onResize);
  }, [hasPin, pinnedBoard]);

  const onBoardKeyDown = (boardIdx: number, e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (!canPin || boards[boardIdx]?.solved) return;
    // Space toggles pin; Enter still submits via the window listener.
    if (e.key === ' ') {
      e.preventDefault();
      e.stopPropagation();
      togglePin(boardIdx);
    }
  };

  return { pinnedBoard, canPin, hasPin, togglePin, jumpBoard, onBoardKeyDown };
}
