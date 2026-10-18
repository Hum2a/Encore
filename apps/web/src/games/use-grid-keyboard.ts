import { useRef, type KeyboardEvent } from 'react';

/** Keyboard navigation only. Pointer input remains owned by usePointerInput. */
export function gridKeyboardTarget(cell: number, key: string, rows: number, cols: number): number {
  const row = Math.floor(cell / cols);
  const col = cell % cols;
  switch (key) {
    case 'ArrowLeft':
      return row * cols + Math.max(0, col - 1);
    case 'ArrowRight':
      return row * cols + Math.min(cols - 1, col + 1);
    case 'ArrowUp':
      return Math.max(0, row - 1) * cols + col;
    case 'ArrowDown':
      return Math.min(rows - 1, row + 1) * cols + col;
    case 'Home':
      return row * cols;
    case 'End':
      return row * cols + cols - 1;
    default:
      return cell;
  }
}

export function useGridKeyboard(rows: number, cols: number, select: (cell: number) => void) {
  const ref = useRef<HTMLDivElement>(null);
  const navigate = (event: KeyboardEvent<HTMLButtonElement>, cell: number) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return false;
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key))
      return false;
    event.preventDefault();
    event.stopPropagation();
    const next = gridKeyboardTarget(cell, event.key, rows, cols);
    select(next);
    ref.current?.querySelector<HTMLButtonElement>(`button[data-grid-cell="${next}"]`)?.focus();
    return true;
  };
  return { ref, navigate };
}
