import type { ZipMove, ZipPlayState, ZipPuzzle } from '@encore/game-zip';
import { fromCell, toCell, waypointAt } from '@encore/game-zip';
import { GridBoard, usePointerInput, vibrate, type CellCoord, type CellRect } from '@encore/ui-kit';
import { useCallback, useMemo, useRef, useState } from 'react';

export interface ZipBoardProps {
  puzzle: ZipPuzzle;
  playState: ZipPlayState;
  onMove: (move: ZipMove) => void;
  onUndo: () => void;
  solved: boolean;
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

export function ZipBoard({ puzzle, playState, onMove, solved }: ZipBoardProps) {
  const { rows, cols } = puzzle;
  const rectsRef = useRef<CellRect[]>([]);
  const [shake, setShake] = useState(false);

  const tracePath = useMemo(
    () => playState.path.map((c) => coordFromCell(c, cols)),
    [playState.path, cols],
  );

  const startCoord = useMemo(() => {
    const start = puzzle.waypoints.find((w) => w.label === 1);
    return start ? coordFromCell(start.cell, cols) : { row: 0, col: 0 };
  }, [puzzle.waypoints, cols]);

  const syncDragToState = useCallback(
    (dragPath: readonly CellCoord[]) => {
      if (dragPath.length === 0) return;

      const targetLen = dragPath.length;
      const currentLen = playState.path.length;

      if (targetLen > currentLen) {
        const coord = dragPath[targetLen - 1]!;
        onMove({ type: 'extend', to: cellFromCoord(coord, cols) });
        return;
      }

      if (targetLen < currentLen) {
        onMove({ type: 'backtrack' });
      }
    },
    [cols, onMove, playState.path.length],
  );

  const { path, clearPath, pointerHandlers } = usePointerInput({
    getCellRects: () => rectsRef.current,
    onDragEnterCell: (_cell, dragPath) => {
      syncDragToState(dragPath);
    },
    onCellRelease: (cell, dragPath) => {
      if (dragPath.length <= 1) {
        const startCell = cellFromCoord(startCoord, cols);
        const tapped = cellFromCoord(cell, cols);
        if (tapped !== startCell && playState.path.length === 1) {
          setShake(true);
          vibrate([20, 40, 20]);
          setTimeout(() => setShake(false), 300);
        } else if (dragPath.length === 2) {
          syncDragToState(dragPath);
        }
      }
      clearPath();
    },
  });

  const overlayPath = path.length > 1 ? path : tracePath;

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
        (grid?.querySelector(`[data-row="${nr}"][data-col="${nc}"] button`) as HTMLElement)?.focus();
      }
      return;
    }
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onMove({ type: 'extend', to: cellFromCoord({ row, col }, cols) });
    }
  };

  return (
    <div className={`flex flex-col items-center gap-4 w-full ${shake ? 'encore-shake' : ''}`}>
      <GridBoard
        rows={rows}
        cols={cols}
        path={overlayPath}
        onRectsChange={(rects) => {
          rectsRef.current = [...rects];
        }}
        pointerHandlers={pointerHandlers}
        aria-label="Zip puzzle board"
        className="touch-none select-none"
        renderCell={(row, col) => {
          const cell = cellFromCoord({ row, col }, cols);
          const label = waypointAt(puzzle, cell);
          const onPath = playState.path.includes(cell);
          const isStart = label === 1;

          const borders: string[] = ['border border-[var(--encore-border)]'];
          const cellIndex = cell;
          for (const n of [
            toCell(row - 1, col, cols),
            toCell(row + 1, col, cols),
            toCell(row, col - 1, cols),
            toCell(row, col + 1, cols),
          ]) {
            if (n >= 0 && n < rows * cols && hasWall(puzzle, cellIndex, n)) {
              if (n === toCell(row - 1, col, cols)) borders.push('border-t-4 border-t-[var(--encore-wall)]');
              if (n === toCell(row + 1, col, cols)) borders.push('border-b-4 border-b-[var(--encore-wall)]');
              if (n === toCell(row, col - 1, cols)) borders.push('border-l-4 border-l-[var(--encore-wall)]');
              if (n === toCell(row, col + 1, cols)) borders.push('border-r-4 border-r-[var(--encore-wall)]');
            }
          }

          return (
            <button
              type="button"
              tabIndex={row === 0 && col === 0 ? 0 : -1}
              data-testid={`zip-cell-${row}-${col}`}
              data-waypoint={label ?? undefined}
              aria-label={
                label !== undefined
                  ? `Waypoint ${label}${onPath ? ', on path' : ''}`
                  : `Cell ${row + 1}, ${col + 1}${onPath ? ', on path' : ''}`
              }
              disabled={solved}
              onKeyDown={(e) => handleKeyDown(row, col, e)}
              className={[
                'encore-focus-ring w-full h-full rounded-sm flex items-center justify-center text-base font-bold',
                ...borders,
                onPath ? 'bg-[var(--encore-cell-trace)]/20' : 'bg-[var(--encore-cell-open)]',
                isStart ? 'ring-2 ring-[var(--encore-focus)]' : '',
              ].join(' ')}
            >
              {label !== undefined ? label : ''}
            </button>
          );
        }}
      />
      <p className="text-sm text-[var(--encore-muted)]" aria-live="polite">
        {solved
          ? 'Solved!'
          : `Path length ${playState.path.length} of ${rows * cols}. Next waypoint: ${nextLabel}. Drag from 1 to trace.`}
      </p>
    </div>
  );
}
