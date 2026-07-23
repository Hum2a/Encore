import type { ZipMove, ZipPlayState, ZipPuzzle } from '@encore/game-zip';
import { fromCell, toCell, waypointAt } from '@encore/game-zip';
import { GridBoard, usePointerInput, vibrate, type CellCoord, type CellRect } from '@encore/ui-kit';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export interface ZipBoardProps {
  puzzle: ZipPuzzle;
  playState: ZipPlayState;
  onMove: (move: ZipMove) => boolean | void;
  onUndo: () => void;
  solved: boolean;
  /** When true, hide status footer (shell provides chrome). */
  compact?: boolean;
  /** Zip solution `{ order }` — used when revealSolution is on. */
  solution?: unknown;
  revealSolution?: boolean;
  /** External shake trigger (illegal moves from host). */
  shakeToken?: number;
  /** Larger cells / higher snap for assistive play. */
  assistive?: boolean;
  /** Optional path overlay for victory replay (cell indices). */
  replayPath?: readonly number[] | null;
}

function coordFromCell(cell: number, cols: number): CellCoord {
  const { row, col } = fromCell(cell, cols);
  return { row, col };
}

function cellFromCoord(coord: CellCoord, cols: number): number {
  return toCell(coord.row, coord.col, cols);
}

function hasWall(puzzle: ZipPuzzle, a: number, b: number): boolean {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  return puzzle.walls.some((w) => w.a === lo && w.b === hi);
}

export function ZipBoard({
  puzzle,
  playState,
  onMove,
  onUndo,
  solved,
  compact = false,
  solution,
  revealSolution = false,
  shakeToken = 0,
  assistive = false,
  replayPath = null,
}: ZipBoardProps) {
  const { rows, cols } = puzzle;
  const rectsRef = useRef<CellRect[]>([]);
  const [shake, setShake] = useState(false);
  const playStateRef = useRef(playState);
  playStateRef.current = playState;
  const localPathRef = useRef(playState.path);
  localPathRef.current = playState.path;

  const triggerShake = useCallback(() => {
    setShake(true);
    vibrate([20, 40, 20]);
    window.setTimeout(() => setShake(false), 300);
  }, []);

  useEffect(() => {
    if (shakeToken > 0) triggerShake();
  }, [shakeToken, triggerShake]);

  const seedPath = useMemo(
    () => playState.path.map((c) => coordFromCell(c, cols)),
    [playState.path, cols],
  );

  const ghostPath = useMemo(() => {
    if (replayPath && replayPath.length >= 2) {
      return replayPath.map((c) => coordFromCell(c, cols));
    }
    if (!revealSolution || !solution || typeof solution !== 'object') return undefined;
    const order = (solution as { order?: readonly number[] }).order;
    if (!order || order.length < 2) return undefined;
    return order.map((c) => coordFromCell(c, cols));
  }, [revealSolution, solution, cols, replayPath]);

  const headCell = playState.path[playState.path.length - 1]!;

  const syncDragToState = useCallback(
    (dragPath: readonly CellCoord[]) => {
      if (dragPath.length === 0) return;
      const targetLen = dragPath.length;
      const currentLen = localPathRef.current.length;

      if (targetLen === currentLen + 1) {
        const coord = dragPath[targetLen - 1]!;
        const to = cellFromCoord(coord, cols);
        const accepted = onMove({ type: 'extend', to });
        if (accepted !== false) {
          localPathRef.current = [...localPathRef.current, to];
        } else {
          triggerShake();
        }
        return;
      }
      if (targetLen === currentLen - 1) {
        const accepted = onMove({ type: 'backtrack' });
        if (accepted !== false) {
          localPathRef.current = localPathRef.current.slice(0, -1);
        }
      }
    },
    [cols, onMove, triggerShake],
  );

  const { path, clearPath, pointerHandlers } = usePointerInput({
    getCellRects: () => rectsRef.current,
    seedPath,
    disabled: solved,
    snapTolerance: assistive ? 20 : 12,
    onDragEnterCell: (_cell, dragPath) => {
      syncDragToState(dragPath);
    },
    onCellRelease: (cell, dragPath) => {
      const current = playStateRef.current;
      if (dragPath.length <= current.path.length && dragPath.length <= 1) {
        const start = puzzle.waypoints.find((w) => w.label === 1);
        const tapped = cellFromCoord(cell, cols);
        if (start && tapped !== start.cell && current.path.length === 1) {
          triggerShake();
        } else if (current.path.length >= 1) {
          const accepted = onMove({ type: 'extend', to: tapped });
          if (accepted === false) triggerShake();
          else localPathRef.current = [...localPathRef.current, tapped];
        }
      } else {
        syncDragToState(dragPath);
      }
      clearPath();
    },
  });

  const overlayPath = path.length > 0 ? path : seedPath;

  const nextLabel = useMemo(() => {
    let max = 1;
    for (const c of playState.path) {
      const label = waypointAt(puzzle, c);
      if (label !== undefined && label > max) max = label;
    }
    return max + 1;
  }, [playState.path, puzzle]);

  const handleKeyDown = (row: number, col: number, e: React.KeyboardEvent) => {
    const deltas: Record<string, [number, number]> = {
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0],
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
    };
    const delta = deltas[e.key];
    if (delta) {
      e.preventDefault();
      const nr = row + delta[0]!;
      const nc = col + delta[1]!;
      if (nr >= 0 && nc >= 0 && nr < rows && nc < cols) {
        const grid = (e.currentTarget as HTMLElement).closest('[role="grid"]');
        (
          grid?.querySelector(`[data-row="${nr}"][data-col="${nc}"] button`) as HTMLElement
        )?.focus();
      }
      return;
    }
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      const accepted = onMove({ type: 'extend', to: cellFromCoord({ row, col }, cols) });
      if (accepted === false) triggerShake();
      return;
    }
    if (e.key === 'z' || e.key === 'Z' || e.key === 'Backspace') {
      e.preventDefault();
      onUndo();
    }
  };

  return (
    <div
      className={`zip-board ${shake ? 'encore-shake' : ''}${assistive ? ' zip-board--assistive' : ''}`}
    >
      <GridBoard
        rows={rows}
        cols={cols}
        path={overlayPath}
        pathStrokeWidth={assistive ? 8 : 6}
        {...(ghostPath ? { ghostPath } : {})}
        onRectsChange={(rects) => {
          rectsRef.current = [...rects];
        }}
        pointerHandlers={pointerHandlers}
        aria-label="Zip puzzle board"
        className="zip-board__grid touch-none select-none"
        renderCell={(row, col) => {
          const cell = cellFromCoord({ row, col }, cols);
          const label = waypointAt(puzzle, cell);
          const onPath = playState.path.includes(cell);
          const isHead = cell === headCell;
          const isStart = label === 1;

          const wallClass: string[] = [];
          for (const [n, edge] of [
            [toCell(row - 1, col, cols), 'zip-cell--wall-t'],
            [toCell(row + 1, col, cols), 'zip-cell--wall-b'],
            [toCell(row, col - 1, cols), 'zip-cell--wall-l'],
            [toCell(row, col + 1, cols), 'zip-cell--wall-r'],
          ] as const) {
            if (n >= 0 && n < rows * cols && hasWall(puzzle, cell, n)) {
              wallClass.push(edge);
            }
          }

          return (
            <button
              type="button"
              tabIndex={isHead || isStart ? 0 : -1}
              data-testid={`zip-cell-${row}-${col}`}
              data-row={row}
              data-col={col}
              data-waypoint={label ?? undefined}
              aria-label={
                label !== undefined
                  ? `Waypoint ${label}${onPath ? ', on path' : ''}`
                  : `Cell row ${row + 1}, column ${col + 1}${onPath ? ', on path' : ''}`
              }
              disabled={solved}
              onKeyDown={(e) => handleKeyDown(row, col, e)}
              className={[
                'zip-cell encore-focus-ring',
                onPath ? 'zip-cell--visited' : '',
                isHead ? 'zip-cell--head' : '',
                ...wallClass,
              ]
                .filter(Boolean)
                .join(' ')}
            >
              {label !== undefined ? <span className="zip-waypoint">{label}</span> : null}
            </button>
          );
        }}
      />
      {!compact && (
        <p className="zip-board__status" aria-live="polite">
          {solved
            ? 'Solved!'
            : `Path ${playState.path.length} / ${rows * cols} · next ${nextLabel}`}
        </p>
      )}
      <span className="sr-only" aria-live="polite">
        {solved
          ? 'Solved!'
          : `Path length ${playState.path.length} of ${rows * cols}. Next waypoint: ${nextLabel}.`}
      </span>
    </div>
  );
}
