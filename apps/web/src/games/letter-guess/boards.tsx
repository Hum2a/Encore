import type { ReactNode } from 'react';
import { letterGuessBoardsClass } from './classes.js';
import './glyph-day.css';

export type LetterGuessBoardsProps = {
  readonly boardCount: number;
  readonly hasPin?: boolean;
  readonly children: ReactNode;
};

/** Multi-board layout chrome (density modifiers via `glyph-boards--N`). */
export function LetterGuessBoards({
  boardCount,
  hasPin = false,
  children,
}: LetterGuessBoardsProps) {
  return <div className={letterGuessBoardsClass(boardCount, hasPin)}>{children}</div>;
}
