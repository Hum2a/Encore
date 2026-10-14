import { useCallback, useEffect, useRef, useState } from 'react';
import {
  appendOrBacktrack,
  coordsEqual,
  nearestCell,
  tapExtend,
  type CellCoord,
  type CellRect,
} from './pointer-path.js';

export interface PointerInputHandlers {
  onCellPress?: (cell: CellCoord, event: PointerEvent) => void;
  onDragEnterCell?: (cell: CellCoord, path: readonly CellCoord[]) => void;
  onCellRelease?: (cell: CellCoord, path: readonly CellCoord[], event: PointerEvent) => void;
  onLongPress?: (cell: CellCoord, event: PointerEvent) => void;
  /** Continuous drag samples for canvas pan, drawn by the caller with animation frames. */
  onDragMove?: (event: PointerEvent) => void;
}

export interface UsePointerInputOptions extends PointerInputHandlers {
  /** Cell hit targets in board-local coordinates */
  getCellRects: () => readonly CellRect[];
  /** Snap tolerance in px. Default 12 */
  snapTolerance?: number;
  /** Long-press threshold ms. Default 500 */
  longPressMs?: number;
  /** Orthogonal adjacency check for tap-to-extend */
  isAdjacent?: (from: CellCoord, to: CellCoord) => boolean;
  disabled?: boolean;
  /**
   * When set, each new press seeds the drag path from this sequence
   * (e.g. current game path) instead of starting empty.
   */
  seedPath?: readonly CellCoord[];
  /** Canvas gestures can opt out of React path updates. */
  trackPath?: boolean;
}

export interface UsePointerInputResult {
  path: readonly CellCoord[];
  clearPath: () => void;
  setPath: (path: readonly CellCoord[]) => void;
  pointerHandlers: {
    onPointerDown: (e: React.PointerEvent) => void;
    onPointerMove: (e: React.PointerEvent) => void;
    onPointerUp: (e: React.PointerEvent) => void;
    onPointerCancel: (e: React.PointerEvent) => void;
  };
}

export function usePointerInput(options: UsePointerInputOptions): UsePointerInputResult {
  const {
    getCellRects,
    snapTolerance = 12,
    longPressMs = 500,
    isAdjacent = (a, b) => Math.abs(a.row - b.row) + Math.abs(a.col - b.col) === 1,
    disabled = false,
    onCellPress,
    onDragEnterCell,
    onCellRelease,
    onLongPress,
    seedPath,
    onDragMove,
    trackPath = true,
  } = options;

  const [path, setPath] = useState<readonly CellCoord[]>([]);
  const pathRef = useRef(path);
  pathRef.current = path;
  const seedRef = useRef(seedPath);
  seedRef.current = seedPath;
  const activePointerId = useRef<number | null>(null);
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dragging = useRef(false);
  const lastCell = useRef<CellCoord | null>(null);

  const clearLongPress = useCallback(() => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  }, []);

  const clearPath = useCallback(() => {
    setPath([]);
    lastCell.current = null;
  }, []);

  const cellAt = useCallback(
    (clientX: number, clientY: number, board: HTMLElement): CellCoord | null => {
      const rect = board.getBoundingClientRect();
      return nearestCell(clientX - rect.left, clientY - rect.top, getCellRects(), snapTolerance);
    },
    [getCellRects, snapTolerance],
  );

  const applyCell = useCallback(
    (_cell: CellCoord, _board: HTMLElement, drag: boolean) => {
      const cell = _cell;
      if (lastCell.current && coordsEqual(lastCell.current, cell)) {
        return;
      }

      setPath((prev) => {
        const next = drag
          ? appendOrBacktrack(prev, cell, isAdjacent)
          : tapExtend(prev, cell, isAdjacent);
        const head = prev[prev.length - 1];
        const nextHead = next[next.length - 1];
        const changed =
          next.length !== prev.length || (!!head && !!nextHead && !coordsEqual(head, nextHead));
        const isHead = !!head && coordsEqual(head, cell);
        if (changed || isHead) {
          lastCell.current = cell;
          onDragEnterCell?.(cell, next);
        }
        return next;
      });
    },
    [isAdjacent, onDragEnterCell],
  );

  const onPointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (disabled || e.isPrimary === false) return;
      if (activePointerId.current !== null) return;

      const board = e.currentTarget as HTMLElement;
      const cell = cellAt(e.clientX, e.clientY, board);
      if (!cell) return;

      activePointerId.current = e.pointerId;
      dragging.current = false;
      board.setPointerCapture(e.pointerId);

      const seeded = seedRef.current;
      const base = seeded && seeded.length > 0 ? [...seeded] : ([] as CellCoord[]);
      const head = base[base.length - 1];
      lastCell.current = head ?? cell;

      let next: CellCoord[];
      if (base.length === 0) {
        next = [cell];
      } else if (head && head.row === cell.row && head.col === cell.col) {
        next = base;
      } else {
        next = appendOrBacktrack(base, cell, isAdjacent);
        if (next.length === base.length && !(head && isAdjacent(head, cell))) {
          // Pressed a non-adjacent cell - keep seeded path; feedback via game layer
          next = base;
          lastCell.current = head ?? null;
        } else {
          lastCell.current = cell;
        }
      }
      if (trackPath) setPath(next);
      else pathRef.current = next;
      onDragEnterCell?.(cell, next);
      onCellPress?.(cell, e.nativeEvent);

      clearLongPress();
      longPressTimer.current = setTimeout(() => {
        if (activePointerId.current === e.pointerId) {
          onLongPress?.(cell, e.nativeEvent);
        }
      }, longPressMs);
    },
    [
      cellAt,
      clearLongPress,
      disabled,
      isAdjacent,
      longPressMs,
      onCellPress,
      onDragEnterCell,
      onLongPress,
      trackPath,
    ],
  );

  const onPointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (disabled || e.pointerId !== activePointerId.current) return;

      const board = e.currentTarget as HTMLElement;
      dragging.current = true;
      clearLongPress();

      const events =
        typeof e.nativeEvent.getCoalescedEvents === 'function'
          ? e.nativeEvent.getCoalescedEvents()
          : [e.nativeEvent];

      for (const pe of events) {
        onDragMove?.(pe);
        const cell = cellAt(pe.clientX, pe.clientY, board);
        if (cell && trackPath) applyCell(cell, board, true);
      }
    },
    [applyCell, cellAt, clearLongPress, disabled, onDragMove, trackPath],
  );

  const finish = useCallback(
    (e: React.PointerEvent) => {
      if (e.pointerId !== activePointerId.current) return;
      clearLongPress();

      const board = e.currentTarget as HTMLElement;
      try {
        board.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }

      const cell = cellAt(e.clientX, e.clientY, board) ?? lastCell.current;
      if (cell) onCellRelease?.(cell, pathRef.current, e.nativeEvent);

      activePointerId.current = null;
      dragging.current = false;
    },
    [cellAt, clearLongPress, onCellRelease],
  );

  useEffect(() => () => clearLongPress(), [clearLongPress]);

  return {
    path,
    clearPath,
    setPath,
    pointerHandlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: finish,
      onPointerCancel: finish,
    },
  };
}
