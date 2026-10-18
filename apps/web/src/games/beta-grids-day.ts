import { useCallback, useEffect, useState } from 'react';

/** Helpers for Lattice, Polar, Crest, Rung, and Needle day QoL. */

export const BETA_RULES_KEYS = {
  lattice: 'encore:lattice-rules',
  polar: 'encore:polar-rules',
  crest: 'encore:crest-rules',
  rung: 'encore:rung-rules',
  needle: 'encore:needle-rules',
} as const;

export const BETA_RULES: Record<keyof typeof BETA_RULES_KEYS, readonly string[]> = {
  lattice: [
    'Fill the 6x6 grid so each row, column, and 2x3 box holds digits 1-6 once.',
    'Tap a cell, then a digit. Notes leaves pencil marks until you commit a digit.',
    'A repeat is marked before you finish.',
  ],
  polar: [
    'Paint every cell ink or open.',
    'Each row and column needs an even split of the two tiles.',
    'Three identical tiles in a line are not allowed.',
    'Cannot flags a cell without painting it.',
  ],
  crest: [
    'Place marks so none share a row, column, or diagonal.',
    'Ghost cells show the lines a mark attacks.',
    'Given marks are locked and look different from yours.',
  ],
  rung: [
    'Climb from the bottom word to the top word.',
    'Change exactly one letter on each rung.',
    'Every step has to be a word.',
  ],
  needle: [
    'The clue words share one category.',
    'Pick that category from the list.',
    'An incorrect choice shows a message. Hints strike out a choice for you.',
  ],
};

export type RulesStorage = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
};

export function rulesDismissed(storage: RulesStorage | null, key: string): boolean {
  if (!storage) return false;
  try {
    return storage.getItem(key) === '1';
  } catch {
    return false;
  }
}

export function dismissRules(storage: RulesStorage | null, key: string): void {
  if (!storage) return;
  try {
    storage.setItem(key, '1');
  } catch {
    /* private mode */
  }
}

export function useBetaRules(
  key: string,
  started: boolean,
  onVisibilityChange?: (open: boolean) => void,
) {
  const [dismissed, setDismissed] = useState(() =>
    rulesDismissed(typeof localStorage === 'undefined' ? null : localStorage, key),
  );
  const [helpOpen, setHelpOpen] = useState(false);
  const dismiss = useCallback(() => {
    dismissRules(typeof localStorage === 'undefined' ? null : localStorage, key);
    setDismissed(true);
    setHelpOpen(false);
  }, [key]);
  const openHelp = useCallback(() => setHelpOpen(true), []);
  const show = helpOpen || (!dismissed && !started);
  useEffect(() => {
    onVisibilityChange?.(show);
    return () => onVisibilityChange?.(false);
  }, [show, onVisibilityChange]);
  return { show, dismiss, openHelp };
}

export function digitRemaining(board: readonly number[], digit: number, size = 6): number {
  let placed = 0;
  for (const value of board) if (value === digit) placed += 1;
  return Math.max(0, size - placed);
}

export function sameDigitCells(board: readonly number[], digit: number): number[] {
  if (digit <= 0) return [];
  const cells: number[] = [];
  for (let i = 0; i < board.length; i++) if ((board[i] ?? 0) === digit) cells.push(i);
  return cells;
}

/** Row, column, and box that contain `cell`, including the cell itself. */
export function focusHouse(cell: number, size = 6, boxH = 2, boxW = 3): Set<number> {
  const row = Math.floor(cell / size);
  const col = cell % size;
  const house = new Set<number>();
  for (let c = 0; c < size; c++) house.add(row * size + c);
  for (let r = 0; r < size; r++) house.add(r * size + col);
  const boxRow = Math.floor(row / boxH) * boxH;
  const boxCol = Math.floor(col / boxW) * boxW;
  for (let r = boxRow; r < boxRow + boxH; r++) {
    for (let c = boxCol; c < boxCol + boxW; c++) house.add(r * size + c);
  }
  return house;
}

export function lineBalance(
  board: readonly number[],
  size: number,
  axis: 'row' | 'col',
  index: number,
): { ink: number; open: number; half: number } {
  let ink = 0;
  let open = 0;
  for (let i = 0; i < size; i++) {
    const cell = axis === 'row' ? index * size + i : i * size + index;
    const value = board[cell] ?? 0;
    if (value === 1) ink += 1;
    else if (value === 2) open += 1;
  }
  return { ink, open, half: size / 2 };
}

export function balanceOverHalf(balance: { ink: number; open: number; half: number }): boolean {
  return balance.ink > balance.half || balance.open > balance.half;
}

export function threeInARowCells(board: readonly number[], size: number): number[] {
  const bad = new Set<number>();
  const scan = (cells: number[]) => {
    let i = 0;
    while (i < cells.length) {
      const value = board[cells[i]!] ?? 0;
      let j = i + 1;
      while (j < cells.length && (board[cells[j]!] ?? 0) === value) j += 1;
      if ((value === 1 || value === 2) && j - i >= 3) {
        for (let k = i; k < j; k++) bad.add(cells[k]!);
      }
      i = j;
    }
  };
  for (let row = 0; row < size; row++) {
    const cells: number[] = [];
    for (let col = 0; col < size; col++) cells.push(row * size + col);
    scan(cells);
  }
  for (let col = 0; col < size; col++) {
    const cells: number[] = [];
    for (let row = 0; row < size; row++) cells.push(row * size + col);
    scan(cells);
  }
  return [...bad];
}

/** Empty cells that share a row, column, or diagonal with a placed mark. */
export function crestGhostCells(board: readonly number[], size: number): Set<number> {
  const marks: number[] = [];
  const n = size * size;
  for (let i = 0; i < n; i++) if ((board[i] ?? 0) === 1) marks.push(i);
  const ghost = new Set<number>();
  for (let i = 0; i < n; i++) {
    if ((board[i] ?? 0) === 1) continue;
    const row = Math.floor(i / size);
    const col = i % size;
    for (const mark of marks) {
      const markRow = Math.floor(mark / size);
      const markCol = mark % size;
      if (
        row === markRow ||
        col === markCol ||
        Math.abs(row - markRow) === Math.abs(col - markCol)
      ) {
        ghost.add(i);
        break;
      }
    }
  }
  return ghost;
}

export type LetterChange = { index: number; from: string; to: string };

export function letterChanges(fromWord: string, toWord: string): LetterChange[] {
  const n = Math.max(fromWord.length, toWord.length);
  const changes: LetterChange[] = [];
  for (let i = 0; i < n; i++) {
    const from = fromWord[i] ?? '';
    const to = toWord[i] ?? '';
    if (from !== to) changes.push({ index: i, from, to });
  }
  return changes;
}

/** Label for the letter that changes between two equal-length steps. */
export function changedLetterLabel(fromWord: string, toWord: string): string {
  if (fromWord.length === 0 || fromWord.length !== toWord.length) return '';
  const changes = letterChanges(fromWord, toWord);
  if (changes.length === 0) return '';
  return changes.map((change) => `${change.from} to ${change.to}`).join(', ');
}

export function namedChangeCopy(changes: readonly LetterChange[]): string {
  if (changes.length === 2) {
    const first = changes[0]!;
    const second = changes[1]!;
    return `That step changes ${first.from} to ${first.to} and ${second.from} to ${second.to}.`;
  }
  const list = changes.map((change) => `${change.from} to ${change.to}`).join(', ');
  return `That step changes ${list}.`;
}

export const RUNG_DICTIONARY_COPY = 'Not in the word list.';
export const RUNG_DISTANCE_COPY = 'Change exactly one letter from the rung above.';
export const RUNG_NEXT_DISTANCE_COPY = 'Change exactly one letter toward the next rung.';
export const RUNG_GAP_COPY = 'Fill the rung above first.';

export type RungStepResult =
  | { kind: 'ok' }
  | { kind: 'dictionary'; copy: string }
  | { kind: 'distance'; copy: string }
  | { kind: 'gap'; copy: string };

export function classifyRungStep(
  previous: string,
  word: string,
  next: string,
  inDictionary: boolean,
): RungStepResult {
  if (previous.length !== word.length) return { kind: 'gap', copy: RUNG_GAP_COPY };
  if (!inDictionary) return { kind: 'dictionary', copy: RUNG_DICTIONARY_COPY };
  const fromPrevious = letterChanges(previous, word);
  if (fromPrevious.length !== 1) {
    if (fromPrevious.length > 1) return { kind: 'distance', copy: namedChangeCopy(fromPrevious) };
    return { kind: 'distance', copy: RUNG_DISTANCE_COPY };
  }
  if (next.length === word.length) {
    const towardNext = letterChanges(word, next);
    if (towardNext.length !== 1) {
      if (towardNext.length > 1) return { kind: 'distance', copy: namedChangeCopy(towardNext) };
      return { kind: 'distance', copy: RUNG_NEXT_DISTANCE_COPY };
    }
  }
  return { kind: 'ok' };
}
