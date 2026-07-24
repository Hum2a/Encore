import type { StitchMove, StitchPlayState, StitchPuzzle } from '@encore/game-stitch';
import { fromCell, toCell, waypointAt } from '@encore/game-stitch';
import { GridBoard, usePointerInput, vibrate, type CellCoord, type CellRect } from '@encore/ui-kit';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { StitchPathStyle } from '../lib/game-prefs.js';
import { playGameSfx, unlockGameSfx, type SfxOptions } from '../lib/game-sfx.js';

export interface StitchBoardProps {
  puzzle: StitchPuzzle;
  playState: StitchPlayState;
  onMove: (move: StitchMove) => boolean | void;
  onUndo: () => void;
  solved: boolean;
  /** When true, hide status footer (shell provides chrome). */
  compact?: boolean;
  /** Stitch solution `{ order }` - used when revealSolution is on. */
  solution?: unknown;
  revealSolution?: boolean;
  /** External shake trigger (illegal moves from host). */
  shakeToken?: number;
  /** Larger cells / higher snap for assistive play. */
  assistive?: boolean;
  /** Optional path overlay for victory replay (cell indices). */
  replayPath?: readonly number[] | null;
  haptics?: boolean;
  illegalShake?: boolean;
  pathWidth?: number;
  pathStyle?: StitchPathStyle;
  sfx?: SfxOptions;
}

function coordFromCell(cell: number, cols: number): CellCoord {
  const { row, col } = fromCell(cell, cols);
  return { row, col };
}

function cellFromCoord(coord: CellCoord, cols: number): number {
  return toCell(coord.row, coord.col, cols);
}

function hasWall(puzzle: StitchPuzzle, a: number, b: number): boolean {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  return puzzle.walls.some((w) => w.a === lo && w.b === hi);
}

export function StitchBoard({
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
  haptics = true,
  illegalShake = true,
  pathWidth = 6,
  pathStyle = 'solid',
  sfx,
}: StitchBoardProps) {
  const { rows, cols } = puzzle;
  const rectsRef = useRef<CellRect[]>([]);
  const [shake, setShake] = useState(false);
  const playStateRef = useRef(playState);
  playStateRef.current = playState;
  const localPathRef = useRef(playState.path);
  localPathRef.current = playState.path;
  const sfxRef = useRef(sfx);
  sfxRef.current = sfx;
  const hapticsRef = useRef(haptics);
  hapticsRef.current = haptics;

  const playSfx = useCallback((event: Parameters<typeof playGameSfx>[0]) => {
    const opts = sfxRef.current;
    if (!opts) return;
    playGameSfx(event, opts);
  }, []);

  const triggerShake = useCallback(() => {
    if (illegalShake) {
      setShake(true);
      window.setTimeout(() => setShake(false), 300);
    }
    vibrate([20, 40, 20], hapticsRef.current);
    playSfx('illegal');
  }, [illegalShake, playSfx]);

  // Host-driven illegal moves: visual shake only (host plays haptics + SFX).
  useEffect(() => {
    if (shakeToken > 0 && illegalShake) {
      setShake(true);
      window.setTimeout(() => setShake(false), 300);
    }
  }, [shakeToken, illegalShake]);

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

  const pathCoordsFromCells = useCallback(
    (cells: readonly number[]) => cells.map((c) => coordFromCell(c, cols)),
    [cols],
  );

  /** Orthogonal and not blocked by a wall - keeps drag overlay honest with engine rules. */
  const isOpenAdjacent = useCallback(
    (from: CellCoord, to: CellCoord) => {
      if (Math.abs(from.row - to.row) + Math.abs(from.col - to.col) !== 1) return false;
      return !hasWall(puzzle, cellFromCoord(from, cols), cellFromCoord(to, cols));
    },
    [cols, puzzle],
  );

  const setPathRef = useRef<(next: readonly CellCoord[]) => void>(() => {});

  const acceptExtend = useCallback(
    (to: number) => {
      const accepted = onMove({ type: 'extend', to });
      if (accepted === false) {
        // Host bumps shakeToken + illegal SFX for invalid extends.
        return false;
      }
      localPathRef.current = [...localPathRef.current, to];
      const label = waypointAt(puzzle, to);
      if (label !== undefined && label > 1) playSfx('waypoint');
      else playSfx('move');
      return true;
    },
    [onMove, playSfx, puzzle],
  );

  const syncDragToState = useCallback(
    (dragPath: readonly CellCoord[]) => {
      if (dragPath.length === 0) return;
      const targetLen = dragPath.length;
      const currentLen = localPathRef.current.length;

      if (targetLen === currentLen + 1) {
        const coord = dragPath[targetLen - 1]!;
        const to = cellFromCoord(coord, cols);
        if (!acceptExtend(to)) {
          setPathRef.current(pathCoordsFromCells(localPathRef.current));
        }
        return;
      }
      if (targetLen === currentLen - 1) {
        const accepted = onMove({ type: 'backtrack' });
        if (accepted !== false) {
          localPathRef.current = localPathRef.current.slice(0, -1);
          playSfx('undo');
        } else {
          setPathRef.current(pathCoordsFromCells(localPathRef.current));
        }
      }
    },
    [acceptExtend, cols, onMove, pathCoordsFromCells, playSfx],
  );

  const { path, clearPath, setPath, pointerHandlers } = usePointerInput({
    getCellRects: () => rectsRef.current,
    seedPath,
    disabled: solved,
    snapTolerance: assistive ? 20 : 12,
    isAdjacent: isOpenAdjacent,
    onDragEnterCell: (_cell, dragPath) => {
      unlockGameSfx();
      syncDragToState(dragPath);
    },
    onCellRelease: (cell, dragPath) => {
      unlockGameSfx();
      const current = playStateRef.current;
      if (dragPath.length <= current.path.length && dragPath.length <= 1) {
        const start = puzzle.waypoints.find((w) => w.label === 1);
        const tapped = cellFromCoord(cell, cols);
        if (start && tapped !== start.cell && current.path.length === 1) {
          triggerShake();
        } else if (current.path.length >= 1) {
          if (!acceptExtend(tapped)) {
            setPath(pathCoordsFromCells(localPathRef.current));
          }
        }
      } else {
        syncDragToState(dragPath);
      }
      clearPath();
    },
  });
  setPathRef.current = setPath;

  const overlayPath = path.length > 0 ? path : seedPath;
  const strokeWidth = assistive ? Math.max(pathWidth, 8) : pathWidth;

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
      unlockGameSfx();
      acceptExtend(cellFromCoord({ row, col }, cols));
      return;
    }
    if (e.key === 'z' || e.key === 'Z' || e.key === 'Backspace') {
      e.preventDefault();
      onUndo();
    }
  };

  return (
    <div
      className={`stitch-board ${shake ? 'encore-shake' : ''}${assistive ? ' stitch-board--assistive' : ''}`}
    >
      <GridBoard
        rows={rows}
        cols={cols}
        path={overlayPath}
        pathStrokeWidth={strokeWidth}
        pathStrokeStyle={pathStyle}
        pathUnderContent
        cellSurface={(row, col) => {
          const cell = cellFromCoord({ row, col }, cols);
          const onPath = playState.path.includes(cell);
          const isHead = cell === headCell;
          if (isHead) {
            return `color-mix(in srgb, var(--stitch-visited, #e8eef8) 70%, var(--stitch-path, #0f1219))`;
          }
          if (onPath) return 'var(--stitch-visited, #e8eef8)';
          return 'var(--stitch-board-bg, var(--encore-surface))';
        }}
        {...(ghostPath ? { ghostPath } : {})}
        onRectsChange={(rects) => {
          rectsRef.current = [...rects];
        }}
        pointerHandlers={pointerHandlers}
        aria-label="Stitch puzzle board"
        className="stitch-board__grid touch-none select-none"
        renderCell={(row, col) => {
          const cell = cellFromCoord({ row, col }, cols);
          const label = waypointAt(puzzle, cell);
          const onPath = playState.path.includes(cell);
          const isHead = cell === headCell;
          const isStart = label === 1;

          const wallClass: string[] = [];
          for (const [n, edge] of [
            [toCell(row - 1, col, cols), 'stitch-cell--wall-t'],
            [toCell(row + 1, col, cols), 'stitch-cell--wall-b'],
            [toCell(row, col - 1, cols), 'stitch-cell--wall-l'],
            [toCell(row, col + 1, cols), 'stitch-cell--wall-r'],
          ] as const) {
            if (n >= 0 && n < rows * cols && hasWall(puzzle, cell, n)) {
              wallClass.push(edge);
            }
          }

          return (
            <button
              type="button"
              tabIndex={isHead || isStart ? 0 : -1}
              data-testid={`stitch-cell-${row}-${col}`}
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
                'stitch-cell encore-focus-ring',
                onPath ? 'stitch-cell--visited' : '',
                isHead ? 'stitch-cell--head' : '',
                ...wallClass,
              ]
                .filter(Boolean)
                .join(' ')}
            >
              {label !== undefined ? <span className="stitch-waypoint">{label}</span> : null}
            </button>
          );
        }}
      />
      {!compact && (
        <p className="stitch-board__status" aria-live="polite">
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
