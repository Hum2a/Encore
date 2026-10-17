import type { StitchMove, StitchPlayState, StitchPuzzle } from '@encore/game-stitch';
import { fromCell, toCell, waypointAt } from '@encore/game-stitch';
import { GridBoard, usePointerInput, vibrate, type CellCoord, type CellRect } from '@encore/ui-kit';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { StitchPathStyle } from '../lib/game-prefs.js';
import { stitchPathThicknessForWidth, useGamePrefs } from '../lib/game-prefs.js';
import { playGameSfx, unlockGameSfx, type SfxOptions } from '../lib/game-sfx.js';
import {
  dismissStitchCoach,
  ghostTail,
  isStitchCoachDismissed,
  isStitchDoubleTap,
  planStitchJump,
  stitchInkPath,
  stitchKeyAction,
  stitchPathIsInstant,
  stitchPinchEnabled,
  stitchPinchScale,
  stitchSegmentColor,
  stitchStatusLine,
  STITCH_COACH_STEPS,
} from './stitch-day.js';
import './stitch-day.css';

export interface StitchBoardProps {
  puzzle: StitchPuzzle;
  playState: StitchPlayState;
  onMove: (move: StitchMove) => boolean | void;
  onUndo: () => void;
  solved: boolean;
  /** When true, hide extra chrome. The next-number status stays visible. */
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
  const { prefs } = useGamePrefs('stitch');
  const rectsRef = useRef<CellRect[]>([]);
  const rootRef = useRef<HTMLDivElement>(null);
  const [shakeCell, setShakeCell] = useState<number | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [coachStep, setCoachStep] = useState(0);
  const [coachOpen, setCoachOpen] = useState(() => !isStitchCoachDismissed());
  const [contrastMore, setContrastMore] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const playStateRef = useRef(playState);
  playStateRef.current = playState;
  const localPathRef = useRef(playState.path);
  localPathRef.current = playState.path;
  const sfxRef = useRef(sfx);
  sfxRef.current = sfx;
  const hapticsRef = useRef(haptics);
  hapticsRef.current = haptics;
  const illegalShakeRef = useRef(illegalShake);
  illegalShakeRef.current = illegalShake;
  const pendingIllegalRef = useRef<number | null>(null);
  const lastTapRef = useRef<{ cell: number; at: number } | null>(null);
  const downPathLenRef = useRef(playState.path.length);
  const zoomRef = useRef(1);
  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const pinchRef = useRef<{ dist: number; scale: number } | null>(null);
  const onUndoRef = useRef(onUndo);
  onUndoRef.current = onUndo;

  const playSfx = useCallback((event: Parameters<typeof playGameSfx>[0]) => {
    const opts = sfxRef.current;
    if (!opts) return;
    playGameSfx(event, opts);
  }, []);

  const flashCell = useCallback((cell: number) => {
    if (!illegalShakeRef.current) return;
    setShakeCell(cell);
    window.setTimeout(() => {
      setShakeCell((current) => (current === cell ? null : current));
    }, 300);
  }, []);

  const triggerShake = useCallback(
    (cell: number) => {
      pendingIllegalRef.current = cell;
      flashCell(cell);
      vibrate([20, 40, 20], hapticsRef.current);
      playSfx('illegal');
    },
    [flashCell, playSfx],
  );

  useEffect(() => {
    if (shakeToken > 0 && illegalShake) {
      const cell = pendingIllegalRef.current ?? playStateRef.current.path.at(-1);
      if (cell !== undefined) flashCell(cell);
    }
  }, [shakeToken, illegalShake, flashCell]);

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const contrast = window.matchMedia('(prefers-contrast: more)');
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => {
      setContrastMore(contrast.matches);
      setReducedMotion(motion.matches);
    };
    apply();
    contrast.addEventListener('change', apply);
    motion.addEventListener('change', apply);
    return () => {
      contrast.removeEventListener('change', apply);
      motion.removeEventListener('change', apply);
    };
  }, []);

  const seedPath = useMemo(
    () => playState.path.map((c) => coordFromCell(c, cols)),
    [playState.path, cols],
  );

  const revealGhost = useMemo(() => {
    if (replayPath && replayPath.length >= 2) {
      return replayPath.map((c) => coordFromCell(c, cols));
    }
    if (!revealSolution || !solution || typeof solution !== 'object') return undefined;
    const order = (solution as { order?: readonly number[] }).order;
    if (!order || order.length < 2) return undefined;
    return order.map((c) => coordFromCell(c, cols));
  }, [revealSolution, solution, cols, replayPath]);

  const headCell = playState.path[playState.path.length - 1]!;

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    if (!root.contains(document.activeElement)) return;
    const { row, col } = fromCell(headCell, cols);
    const button = root.querySelector(
      `[data-row="${row}"][data-col="${col}"] button`,
    ) as HTMLElement | null;
    button?.focus();
  }, [headCell, cols]);

  const pathCoordsFromCells = useCallback(
    (cells: readonly number[]) => cells.map((c) => coordFromCell(c, cols)),
    [cols],
  );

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
      pendingIllegalRef.current = to;
      const accepted = onMove({ type: 'extend', to });
      if (accepted === false) {
        flashCell(to);
        return false;
      }
      pendingIllegalRef.current = null;
      localPathRef.current = [...localPathRef.current, to];
      const label = waypointAt(puzzle, to);
      if (label !== undefined && label > 1) playSfx('waypoint');
      else playSfx('move');
      return true;
    },
    [flashCell, onMove, playSfx, puzzle],
  );

  const syncDragToState = useCallback(
    (dragPath: readonly CellCoord[]) => {
      if (pinchRef.current) return;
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

  const applyJump = useCallback(
    (target: number) => {
      const jump = planStitchJump(playStateRef.current, target);
      if (!jump) {
        if (playStateRef.current.path.at(-1) !== target) triggerShake(target);
        return;
      }
      if (jump.kind === 'backtrack') {
        for (let i = 0; i < jump.steps; i++) onUndoRef.current();
        return;
      }
      for (const to of jump.cells) {
        if (!acceptExtend(to)) break;
      }
    },
    [acceptExtend, triggerShake],
  );

  const getCellRects = useCallback(() => {
    const scale = zoomRef.current;
    const rects = rectsRef.current;
    if (scale === 1) return rects;
    return rects.map((rect) => ({
      row: rect.row,
      col: rect.col,
      x: rect.x * scale,
      y: rect.y * scale,
      size: rect.size * scale,
    }));
  }, []);

  const { path, clearPath, setPath, pointerHandlers } = usePointerInput({
    getCellRects,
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
      const tapped = cellFromCoord(cell, cols);
      const dragged = dragPath.length > downPathLenRef.current;
      const now = performance.now();
      const doubleTap = isStitchDoubleTap(lastTapRef.current, tapped, now, dragged);
      if (!dragged) lastTapRef.current = { cell: tapped, at: now };
      if (doubleTap && waypointAt(puzzle, tapped) !== undefined) {
        applyJump(tapped);
        clearPath();
        return;
      }
      if (dragPath.length <= current.path.length && dragPath.length <= 1) {
        const start = puzzle.waypoints.find((w) => w.label === 1);
        if (start && tapped !== start.cell && current.path.length === 1) {
          triggerShake(tapped);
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

  const wrappedPointerHandlers = {
    onPointerDown: (event: React.PointerEvent) => {
      pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
      downPathLenRef.current = localPathRef.current.length;
      if (pointersRef.current.size >= 2 && stitchPinchEnabled(window.innerWidth)) {
        const pts = [...pointersRef.current.values()];
        const dist = Math.hypot(pts[0]!.x - pts[1]!.x, pts[0]!.y - pts[1]!.y);
        pinchRef.current = { dist: Math.max(dist, 1), scale: zoomRef.current };
        setDrawing(false);
        return;
      }
      if (pinchRef.current) return;
      pointerHandlers.onPointerDown(event);
      setDrawing(true);
    },
    onPointerMove: (event: React.PointerEvent) => {
      if (pointersRef.current.has(event.pointerId)) {
        pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
      }
      if (pinchRef.current && pointersRef.current.size >= 2) {
        const pts = [...pointersRef.current.values()];
        const dist = Math.hypot(pts[0]!.x - pts[1]!.x, pts[0]!.y - pts[1]!.y);
        const next = stitchPinchScale(pinchRef.current.scale, pinchRef.current.dist, dist);
        zoomRef.current = next;
        setZoom(next);
        return;
      }
      if (pinchRef.current) return;
      pointerHandlers.onPointerMove(event);
    },
    onPointerUp: (event: React.PointerEvent) => {
      pointersRef.current.delete(event.pointerId);
      if (pointersRef.current.size < 2) pinchRef.current = null;
      pointerHandlers.onPointerUp(event);
      if (pointersRef.current.size === 0) setDrawing(false);
    },
    onPointerCancel: (event: React.PointerEvent) => {
      pointersRef.current.delete(event.pointerId);
      pinchRef.current = null;
      pointerHandlers.onPointerCancel(event);
      if (pointersRef.current.size === 0) setDrawing(false);
    },
  };

  const overlayPath = path.length > 0 ? path : seedPath;
  const strokeWidth = assistive ? Math.max(pathWidth, 8) : pathWidth;
  const ink = stitchInkPath(prefs.preset, contrastMore);
  const tail = ghostTail(overlayPath, drawing);
  const drawnPath = tail ? overlayPath.slice(0, -1) : overlayPath;
  // Segment hues are for a solid path. Dashed and glow keep one stroke so those prefs still apply.
  const segmented = !ink && pathStyle === 'solid' && drawnPath.length >= 2;
  const coloredPaths = segmented
    ? drawnPath.slice(1).map((_, index) => ({
        cells: [drawnPath[index]!, drawnPath[index + 1]!] as const,
        color: stitchSegmentColor(index),
      }))
    : undefined;
  const boardPath = segmented ? drawnPath.slice(0, 1) : drawnPath;
  const dragGhost = tail ? [tail[0], tail[1]] : undefined;
  const activeGhost = dragGhost ?? revealGhost;
  const thickness = stitchPathThicknessForWidth(pathWidth);
  const instantPath = stitchPathIsInstant(reducedMotion);

  const nextLabel = useMemo(() => {
    let max = 1;
    for (const c of playState.path) {
      const label = waypointAt(puzzle, c);
      if (label !== undefined && label > max) max = label;
    }
    return max + 1;
  }, [playState.path, puzzle]);

  const showCoach = coachOpen && prefs.coachHints && !solved;
  const coach = STITCH_COACH_STEPS[Math.min(coachStep, STITCH_COACH_STEPS.length - 1)]!;

  const closeCoach = () => {
    dismissStitchCoach();
    setCoachOpen(false);
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (solved) return;
    if (event.key === 'z' || event.key === 'Z') {
      event.preventDefault();
      onUndo();
      return;
    }
    const action = stitchKeyAction(playStateRef.current, event.key);
    if (action.type === 'ignore') return;
    event.preventDefault();
    unlockGameSfx();
    if (action.type === 'backtrack') {
      onUndo();
      return;
    }
    acceptExtend(action.to);
  };

  return (
    <div
      ref={rootRef}
      className={`stitch-board${assistive ? ' stitch-board--assistive' : ''}${compact ? ' stitch-board--compact' : ''}`}
      data-stitch-contrast={ink ? 'ink' : 'segment'}
      data-stitch-thickness={thickness}
      data-stitch-motion={instantPath ? 'instant' : 'live'}
      data-stitch-drawing={drawing ? 'on' : 'off'}
    >
      <div className="stitch-board__viewport">
        <GridBoard
          rows={rows}
          cols={cols}
          path={boardPath}
          pathStrokeWidth={strokeWidth}
          pathStrokeStyle={pathStyle}
          pathUnderContent
          {...(coloredPaths ? { coloredPaths } : {})}
          cellSurface={(row, col) => {
            const cell = cellFromCoord({ row, col }, cols);
            const onPath = playState.path.includes(cell);
            const isHead = cell === headCell;
            if (ink) {
              if (isHead) return 'var(--encore-surface)';
              if (onPath) return 'var(--encore-surface)';
              return 'var(--stitch-board-bg, var(--encore-surface))';
            }
            if (isHead) {
              return `color-mix(in srgb, var(--stitch-visited, #e8eef8) 70%, var(--stitch-path, #0f1219))`;
            }
            if (onPath) return 'var(--stitch-visited, #e8eef8)';
            return 'var(--stitch-board-bg, var(--encore-surface))';
          }}
          {...(activeGhost && activeGhost.length >= 2 ? { ghostPath: activeGhost } : {})}
          onRectsChange={(rects) => {
            rectsRef.current = [...rects];
          }}
          pointerHandlers={wrappedPointerHandlers}
          aria-label="Stitch puzzle board"
          className="stitch-board__grid touch-none select-none"
          style={{ ['--stitch-zoom' as string]: String(zoom) }}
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
                onKeyDown={handleKeyDown}
                className={[
                  'stitch-cell encore-focus-ring',
                  onPath ? 'stitch-cell--visited' : '',
                  isHead ? 'stitch-cell--head' : '',
                  shakeCell === cell ? 'stitch-cell--illegal' : '',
                  ...wallClass,
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                {label !== undefined ? (
                  <span className="stitch-waypoint stitch-waypoint--halo">{label}</span>
                ) : null}
              </button>
            );
          }}
        />
      </div>
      {showCoach ? (
        <div className="stitch-coach" role="region" aria-label="Stitch coach">
          <p className="stitch-coach__step">
            Step {Math.min(coachStep, STITCH_COACH_STEPS.length - 1) + 1} of{' '}
            {STITCH_COACH_STEPS.length}
          </p>
          <p className="stitch-coach__title">{coach.title}</p>
          <p className="stitch-coach__body">{coach.body}</p>
          <div className="stitch-coach__actions">
            <button
              type="button"
              className="stitch-coach__btn encore-focus-ring"
              onClick={closeCoach}
            >
              Dismiss
            </button>
            <button
              type="button"
              className="stitch-coach__btn stitch-coach__btn--primary encore-focus-ring"
              onClick={() => {
                if (coachStep >= STITCH_COACH_STEPS.length - 1) closeCoach();
                else setCoachStep((step) => step + 1);
              }}
            >
              {coachStep >= STITCH_COACH_STEPS.length - 1 ? 'Done' : 'Next'}
            </button>
          </div>
        </div>
      ) : null}
      <p className="stitch-board__status" data-testid="stitch-status" aria-live="polite">
        {stitchStatusLine({
          solved,
          pathLength: playState.path.length,
          cellCount: rows * cols,
          nextLabel,
        })}
      </p>
    </div>
  );
}
