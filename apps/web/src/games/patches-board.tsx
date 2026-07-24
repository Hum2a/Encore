import type {
  PatchesMove,
  PatchesPlayState,
  PatchesPuzzle,
  Rect,
  ShapeClass,
} from '@encore/game-patches';
import { matchesClue, rectFromCorners, resizeRectToward, toCell } from '@encore/game-patches';
import { GridBoard, usePointerInput, vibrate, type CellCoord, type CellRect } from '@encore/ui-kit';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import { playGameSfx, unlockGameSfx, type SfxOptions } from '../lib/game-sfx.js';

/** Encore-owned seed palette (reference mechanic only — own hues). */
export const PATCHES_REGION_COLORS = [
  '#ea580c', // orange
  '#ca8a04', // gold
  '#16a34a', // green
  '#7c3aed', // violet
  '#0d9488', // teal
  '#2563eb', // blue
  '#db2777', // pink
  '#be123c', // rose
  '#57534e', // stone
  '#0891b2', // cyan
] as const;

export interface PatchesBoardProps {
  puzzle: PatchesPuzzle;
  playState: PatchesPlayState;
  onMove: (move: PatchesMove) => boolean | void;
  onUndo: () => void;
  solved: boolean;
  compact?: boolean;
  solution?: unknown;
  revealSolution?: boolean;
  shakeToken?: number;
  assistive?: boolean;
  haptics?: boolean;
  illegalShake?: boolean;
  sfx?: SfxOptions;
}

function cellFromCoord(coord: CellCoord, cols: number): number {
  return toCell(coord.row, coord.col, cols);
}

function clueIndexAt(puzzle: PatchesPuzzle, cell: number): number {
  return puzzle.clues.findIndex((c) => c.cell === cell);
}

function regionColor(index: number): string {
  return PATCHES_REGION_COLORS[index % PATCHES_REGION_COLORS.length]!;
}

function lightFill(hex: string, pct = 22): string {
  return `color-mix(in srgb, ${hex} ${pct}%, white)`;
}

function shapeWord(shape: ShapeClass): string {
  if (shape === 'square') return 'square';
  if (shape === 'wide') return 'wide rectangle';
  if (shape === 'tall') return 'tall rectangle';
  return 'any shape';
}

function paintRegion(
  ctx: CanvasRenderingContext2D,
  rects: readonly CellRect[],
  rect: Rect,
  color: string,
  opts: { fillAlpha: number; lineWidth: number; dashed?: boolean },
) {
  const tl = rects.find((x) => x.row === rect.r0 && x.col === rect.c0);
  const br = rects.find((x) => x.row === rect.r1 && x.col === rect.c1);
  if (!tl || !br) return;
  const x = tl.x + 1;
  const y = tl.y + 1;
  const w = br.x + br.size - tl.x - 2;
  const h = br.y + br.size - tl.y - 2;
  ctx.fillStyle = lightFill(color, 28);
  ctx.globalAlpha = opts.fillAlpha;
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') ctx.roundRect(x, y, w, h, 4);
  else ctx.rect(x, y, w, h);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = color;
  ctx.lineWidth = opts.lineWidth;
  ctx.setLineDash(opts.dashed ? [5, 4] : []);
  ctx.stroke();
  ctx.setLineDash([]);
}

export function PatchesBoard({
  puzzle,
  playState,
  onMove,
  solved,
  compact = false,
  solution,
  revealSolution = false,
  shakeToken = 0,
  assistive = false,
  haptics = true,
  illegalShake = true,
  sfx,
}: PatchesBoardProps) {
  const { rows, cols } = puzzle;
  const rectsRef = useRef<CellRect[]>([]);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const boardWrapRef = useRef<HTMLDivElement>(null);
  const [shake, setShake] = useState(false);
  const [focusSeed, setFocusSeed] = useState(0);
  const playStateRef = useRef(playState);
  playStateRef.current = playState;
  const draftRef = useRef<Rect | null>(null);
  const dragClueRef = useRef<number | null>(null);
  /** When set, drag resizes an existing placement; otherwise grow from seed. */
  const resizeBaseRef = useRef<Rect | null>(null);
  const movedRef = useRef(false);
  const sfxRef = useRef(sfx);
  sfxRef.current = sfx;
  const hapticsRef = useRef(haptics);
  hapticsRef.current = haptics;
  const rafRef = useRef<number | null>(null);

  const playSfx = useCallback((event: Parameters<typeof playGameSfx>[0]) => {
    const opts = sfxRef.current;
    if (!opts) return;
    playGameSfx(event, opts);
  }, []);

  useEffect(() => {
    if (shakeToken > 0 && illegalShake) {
      setShake(true);
      window.setTimeout(() => setShake(false), 300);
    }
  }, [shakeToken, illegalShake]);

  const paintOverlay = useCallback(() => {
    const canvas = overlayRef.current;
    const wrap = boardWrapRef.current;
    const rects = rectsRef.current;
    if (!canvas || !wrap || rects.length === 0) return;
    const board = wrap.querySelector('.encore-board') as HTMLElement | null;
    const size = board?.clientWidth || rects[0]!.size * cols;
    const dpr = window.devicePixelRatio || 1;
    if (canvas.width !== Math.floor(size * dpr) || canvas.height !== Math.floor(size * dpr)) {
      canvas.width = Math.floor(size * dpr);
      canvas.height = Math.floor(size * dpr);
      canvas.style.width = `${size}px`;
      canvas.style.height = `${size}px`;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    const state = playStateRef.current;
    const dragging = dragClueRef.current;
    state.regions.forEach((rect, i) => {
      if (!rect) return;
      // Hide committed region while actively editing it (draft paints instead).
      if (dragging === i && draftRef.current) return;
      const mismatched = !matchesClue(rect, puzzle.clues[i]!, cols);
      paintRegion(ctx, rects, rect, regionColor(i), {
        fillAlpha: mismatched ? 0.35 : 0.55,
        lineWidth: 2.5,
        dashed: mismatched,
      });
    });

    if (revealSolution && solution && typeof solution === 'object') {
      const regions = (solution as { regions?: readonly Rect[] }).regions;
      if (regions) {
        for (let i = 0; i < regions.length; i++) {
          if (state.regions[i]) continue;
          paintRegion(ctx, rects, regions[i]!, regionColor(i), { fillAlpha: 0.2, lineWidth: 1.5 });
        }
      }
    }

    const draft = draftRef.current;
    const clueIndex = dragClueRef.current;
    if (draft && clueIndex != null) {
      const mismatched = !matchesClue(draft, puzzle.clues[clueIndex]!, cols);
      paintRegion(ctx, rects, draft, regionColor(clueIndex), {
        fillAlpha: 0.45,
        lineWidth: 3,
        dashed: mismatched,
      });
    }
  }, [cols, puzzle.clues, revealSolution, solution]);

  const schedulePaint = useCallback(() => {
    if (rafRef.current != null) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      paintOverlay();
    });
  }, [paintOverlay]);

  useEffect(() => {
    schedulePaint();
  }, [playState.regions, schedulePaint]);

  const acceptSet = useCallback(
    (clueIndex: number, rect: Rect) => {
      const accepted = onMove({ type: 'setRect', clueIndex, rect });
      if (accepted === false) {
        if (illegalShake) {
          setShake(true);
          window.setTimeout(() => setShake(false), 300);
        }
        vibrate([20, 40, 20], hapticsRef.current);
        playSfx('illegal');
        return false;
      }
      playSfx('move');
      vibrate(8, hapticsRef.current);
      return true;
    },
    [onMove, illegalShake, playSfx],
  );

  const beginDrag = useCallback(
    (coord: CellCoord) => {
      unlockGameSfx();
      movedRef.current = false;
      const cell = cellFromCoord(coord, cols);
      const state = playStateRef.current;
      const seedClue = clueIndexAt(puzzle, cell);
      const owner = (() => {
        for (let i = 0; i < state.regions.length; i++) {
          const rect = state.regions[i];
          if (!rect) continue;
          if (
            coord.row >= rect.r0 &&
            coord.row <= rect.r1 &&
            coord.col >= rect.c0 &&
            coord.col <= rect.c1
          ) {
            return i;
          }
        }
        return -1;
      })();

      const clueIndex = seedClue >= 0 ? seedClue : owner;
      if (clueIndex < 0) {
        const selected = state.selected;
        if (selected == null) return;
        const seed = puzzle.clues[selected]!.cell;
        const existing = state.regions[selected] ?? null;
        onMove({ type: 'select', clueIndex: selected });
        dragClueRef.current = selected;
        resizeBaseRef.current = existing;
        draftRef.current = existing ?? rectFromCorners(seed, cell, cols);
        schedulePaint();
        return;
      }

      onMove({ type: 'select', clueIndex });
      dragClueRef.current = clueIndex;
      const existing = state.regions[clueIndex] ?? null;
      resizeBaseRef.current = existing;
      // Keep current patch while editing; only start as a seed cell when empty.
      draftRef.current =
        existing ?? ({ r0: coord.row, c0: coord.col, r1: coord.row, c1: coord.col } satisfies Rect);
      schedulePaint();
    },
    [cols, onMove, puzzle, schedulePaint],
  );

  const updateDraft = useCallback(
    (coord: CellCoord) => {
      const clueIndex = dragClueRef.current;
      if (clueIndex == null) return;
      movedRef.current = true;
      const seed = puzzle.clues[clueIndex]!.cell;
      const base = resizeBaseRef.current;
      // Keep the drag-start rect as the resize base so the opposite corner stays stable.
      draftRef.current = base
        ? resizeRectToward(base, seed, coord, cols)
        : rectFromCorners(seed, cellFromCoord(coord, cols), cols);
      schedulePaint();
    },
    [cols, puzzle, schedulePaint],
  );

  const endDrag = useCallback(() => {
    const clueIndex = dragClueRef.current;
    const draft = draftRef.current;
    const moved = movedRef.current;
    const prior = clueIndex != null ? playStateRef.current.regions[clueIndex] : null;
    dragClueRef.current = null;
    draftRef.current = null;
    resizeBaseRef.current = null;
    movedRef.current = false;
    schedulePaint();
    if (clueIndex == null || !draft) return;
    // Tap without drag: keep existing patch; don't collapse to a 1×1.
    if (!moved && prior) return;
    acceptSet(clueIndex, draft);
  }, [acceptSet, schedulePaint]);

  const clearPathRef = useRef<() => void>(() => undefined);
  const { pointerHandlers, clearPath } = usePointerInput({
    getCellRects: () => rectsRef.current,
    snapTolerance: assistive ? 20 : 12,
    disabled: solved,
    isAdjacent: () => true,
    onCellPress: (cell) => beginDrag(cell),
    onDragEnterCell: (cell) => updateDraft(cell),
    onCellRelease: () => {
      endDrag();
      clearPathRef.current();
    },
    onLongPress: (cell) => {
      const idx = clueIndexAt(puzzle, cellFromCoord(cell, cols));
      if (idx >= 0) onMove({ type: 'clear', clueIndex: idx });
    },
  });
  clearPathRef.current = clearPath;

  const onBoardKeyDown = useCallback(
    (e: ReactKeyboardEvent) => {
      if (solved) return;
      const n = puzzle.clues.length;
      if (n === 0) return;

      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        setFocusSeed((i) => (i + 1) % n);
        return;
      }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        setFocusSeed((i) => (i - 1 + n) % n);
        return;
      }
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onMove({ type: 'select', clueIndex: focusSeed });
        return;
      }
      if (
        e.key === 'Backspace' ||
        e.key === 'Delete' ||
        (e.key === 'c' && (e.metaKey || e.ctrlKey))
      ) {
        e.preventDefault();
        const idx = playStateRef.current.selected ?? focusSeed;
        onMove({ type: 'clear', clueIndex: idx });
      }
    },
    [solved, puzzle.clues.length, focusSeed, onMove],
  );

  useEffect(() => {
    if (playState.selected != null) setFocusSeed(playState.selected);
  }, [playState.selected]);

  const cellOwner = useMemo(() => {
    const map = new Map<number, number>();
    playState.regions.forEach((rect, i) => {
      if (!rect) return;
      for (let r = rect.r0; r <= rect.r1; r++) {
        for (let c = rect.c0; c <= rect.c1; c++) {
          map.set(toCell(r, c, cols), i);
        }
      }
    });
    return map;
  }, [playState.regions, cols]);

  const renderCell = useCallback(
    (row: number, col: number) => {
      const cell = toCell(row, col, cols);
      const clueIndex = clueIndexAt(puzzle, cell);
      const owner = cellOwner.get(cell);
      const selected = playState.selected;
      const clue = clueIndex >= 0 ? puzzle.clues[clueIndex]! : null;
      const color =
        clueIndex >= 0 ? regionColor(clueIndex) : owner != null ? regionColor(owner) : undefined;
      const isSelected = selected != null && (selected === clueIndex || selected === owner);
      const isFocusSeed = clueIndex >= 0 && clueIndex === focusSeed;

      return (
        <div
          className={[
            'patches-cell',
            clue ? 'patches-cell--seed' : '',
            isSelected ? 'patches-cell--selected' : '',
            isFocusSeed ? 'patches-cell--focus' : '',
            owner != null ? 'patches-cell--filled' : '',
          ]
            .filter(Boolean)
            .join(' ')}
          data-cell={`${row},${col}`}
          data-clue={clueIndex >= 0 ? String(clueIndex) : undefined}
          tabIndex={clue && isFocusSeed ? 0 : -1}
          role={clue ? 'button' : undefined}
          style={color ? { ['--patches-region' as string]: color } : undefined}
          aria-label={
            clue
              ? [
                  clue.size != null ? `Size ${clue.size}` : null,
                  shapeWord(clue.shape),
                  'seed',
                  isSelected ? 'selected' : null,
                ]
                  .filter(Boolean)
                  .join(', ')
              : owner != null
                ? `Region ${owner + 1}`
                : `Cell ${row + 1}, ${col + 1}`
          }
          onFocus={() => {
            if (clueIndex >= 0) setFocusSeed(clueIndex);
          }}
        >
          {clue ? (
            <span
              className={[
                'patches-seed',
                `patches-seed--${clue.shape}`,
                clue.size == null ? 'patches-seed--shape-only' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              data-seed={clueIndex}
              style={{ background: color }}
            >
              {clue.size != null ? <span className="patches-seed__size">{clue.size}</span> : null}
            </span>
          ) : null}
        </div>
      );
    },
    [puzzle, cols, cellOwner, playState.selected, focusSeed],
  );

  const placedCount = playState.regions.filter(Boolean).length;

  return (
    <div
      ref={boardWrapRef}
      className={[
        'patches-board',
        shake ? 'encore-shake' : '',
        solved ? 'patches-board--solved' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      onKeyDown={onBoardKeyDown}
    >
      <div className="patches-board__stage">
        <GridBoard
          rows={rows}
          cols={cols}
          path={[]}
          renderCell={renderCell}
          onRectsChange={(rects) => {
            rectsRef.current = [...rects];
            schedulePaint();
          }}
          pointerHandlers={pointerHandlers}
          aria-label="Patches puzzle board"
          className="patches-board__grid"
        />
        <canvas ref={overlayRef} className="patches-board__overlay" aria-hidden />
      </div>

      <div className="patches-legend" aria-label="Shape key">
        <p className="patches-legend__lead">Complete each shape to fill the grid</p>
        <ul className="patches-legend__list">
          <li>
            <span className="patches-legend__icon patches-legend__icon--square" aria-hidden />
            Square
          </li>
          <li>
            <span className="patches-legend__icon patches-legend__icon--tall" aria-hidden />
            Tall
          </li>
          <li>
            <span className="patches-legend__icon patches-legend__icon--wide" aria-hidden />
            Wide
          </li>
          <li>
            <span className="patches-legend__icon patches-legend__icon--any" aria-hidden />
            Any
          </li>
        </ul>
        <p className="patches-legend__note">If a shape has a number, it must be that size.</p>
      </div>

      {!compact ? (
        <p className="patches-board__status" aria-live="polite">
          {solved
            ? 'Solved'
            : `Regions ${placedCount}/${puzzle.clues.length}${
                playState.selected != null ? ` · seed ${playState.selected + 1}` : ''
              }`}
        </p>
      ) : (
        <span className="sr-only" aria-live="polite">
          {solved
            ? 'Solved'
            : `Regions ${placedCount} of ${puzzle.clues.length}${
                playState.selected != null ? `, seed ${playState.selected + 1} selected` : ''
              }`}
        </span>
      )}
    </div>
  );
}
