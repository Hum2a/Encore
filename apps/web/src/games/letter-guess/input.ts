import { useEffect, useRef } from 'react';

/** True when a physical keystroke should not drive the letter-guess board. */
export function isLetterGuessTypingTarget(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  return el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable;
}

export type LetterGuessKeyHandlers = {
  readonly disabled: boolean;
  readonly onType: (letter: string) => void;
  readonly onSubmit: () => void;
  readonly onBackspace: () => void;
  /** Hex and up: previous unsolved board. */
  readonly onPrevBoard?: (() => void) | undefined;
  /** Hex and up: next unsolved board. */
  readonly onNextBoard?: (() => void) | undefined;
};

/**
 * Window keydown for letter-guess family (chrome + physical keys).
 * Same input exception as Glyph/Kinship - not `usePointerInput`.
 * Handlers are read from refs so callers need not memoize.
 */
export function useLetterGuessKeys({
  disabled,
  onType,
  onSubmit,
  onBackspace,
  onPrevBoard,
  onNextBoard,
}: LetterGuessKeyHandlers): void {
  const onTypeRef = useRef(onType);
  const onSubmitRef = useRef(onSubmit);
  const onBackspaceRef = useRef(onBackspace);
  const onPrevRef = useRef(onPrevBoard);
  const onNextRef = useRef(onNextBoard);
  onTypeRef.current = onType;
  onSubmitRef.current = onSubmit;
  onBackspaceRef.current = onBackspace;
  onPrevRef.current = onPrevBoard;
  onNextRef.current = onNextBoard;

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (disabled || isLetterGuessTypingTarget(e.target)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        onSubmitRef.current();
        return;
      }
      if (e.key === 'Backspace') {
        e.preventDefault();
        onBackspaceRef.current();
        return;
      }
      if (e.key === ']' && onNextRef.current) {
        e.preventDefault();
        onNextRef.current();
        return;
      }
      if (e.key === '[' && onPrevRef.current) {
        e.preventDefault();
        onPrevRef.current();
        return;
      }
      if (/^[a-zA-Z]$/.test(e.key)) {
        e.preventDefault();
        onTypeRef.current(e.key);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [disabled]);
}
