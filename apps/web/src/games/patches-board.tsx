import type { PatchesMove, PatchesPlayState, PatchesPuzzle, Rect } from '@encore/game-patches';
import { fromCell, rectFromCorners, toCell } from '@encore/game-patches';
import { GridBoard, usePointerInput, vibrate, type CellCoord, type CellRect } from '@encore/ui-kit';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { playGameSfx, unlockGameSfx, type SfxOptions } from '../lib/game-sfx.js';

/** Encore-owned region palette (not third-party colours). */
export const PATCHES_REGION_COLORS = [
  '#0d9488',
  '#b45309',
  '#1d4ed8',
  '#be123c',
  '#4d7c0f',
  '#7c3aed',
  '#0f766e',
  '#c2410c',
] as const;

const HATCH_PATTERNS = ['dots', 'stripes', 'grid', 'diag', 'cross', 'waves'] as const;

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

function coordFromCell(cell: number, cols: number): CellCoord {
  const { row, col } = fromCell(cell, cols);
  return { row, col };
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

function hatchFor(index: number): (typeof HATCH_PATTERNS)[number] {
  return HATCH_PATTERNS[index % HATCH_PATTERNS.length]!;
}

function shapeLabel(shape: string): string {
  if (shape === 'square') return '□';
  if (shape === 'wide') return '▭';
  if (shape === 'tall') return '▯';
  return '◇';
}

function clueCaption(size: number | null, shape: string): string {
  const parts: string[] = [];
  if (size != null) parts.push(String(size));
  if (shape !== 'any') parts.push(shapeLabel(shape));
  return parts.join('·') || '·';
}

function lightFill(hex: string): string {
  return `color-mix(in srgb, ${hex} 32%, white)`;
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
  const playStateRef = useRef(playState);
  playStateRef.current = playState;
  const draftRef = useRef<Rect | null>(null);
  const dragClueRef = useRef<number | null>(null);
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

    const draft = draftRef.current;
    const clueIndex = dragClueRef.current;
    if (!draft || clueIndex == null) return;

    const color = regionColor(clueIndex);
    ctx.fillStyle = lightFill(color);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    for (let r = draft.r0; r <= draft.r1; r++) {
      for (let c = draft.c0; c <= draft.c1; c++) {
        const cellRect = rects.find((x) => x.row === r && x.col === c);
        if (!cellRect) continue;
        ctx.globalAlpha = 0.5;
        ctx.fillRect(cellRect.x, cellRect.y, cellRect.size, cellRect.size);
      }
    }
    const tl = rects.find((x) => x.row === draft.r0 && x.col === draft.c0);
    const br = rects.find((x) => x.row === draft.r1 && x.col === draft.c1);
    if (tl && br) {
      ctx.globalAlpha = 1;
      ctx.strokeRect(tl.x + 1, tl.y + 1, br.x + br.size - tl.x - 2, br.y + br.size - tl.y - 2);
    }
  }, [cols]);

  const schedulePaint = useCallback(() => {
    if (rafRef.current != null) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      paintOverlay();
    });
  }, [paintOverlay]);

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
      const cell = cellFromCoord(coord, cols);
      const clueIndex = clueIndexAt(puzzle, cell);
      if (clueIndex >= 0) {
        onMove({ type: 'select', clueIndex });
        dragClueRef.current = clueIndex;
        draftRef.current = { r0: coord.row, c0: coord.col, r1: coord.row, c1: coord.col };
        schedulePaint();
        return;
      }
      const selected = playStateRef.current.selected;
      if (selected != null) {
        const seed = puzzle.clues[selected]!.cell;
        dragClueRef.current = selected;
        draftRef.current = rectFromCorners(seed, cell, cols);
        schedulePaint();
      }
    },
    [cols, onMove, puzzle, schedulePaint],
  );

  const updateDraft = useCallback(
    (coord: CellCoord) => {
      const clueIndex = dragClueRef.current;
      if (clueIndex == null) return;
      const seed = puzzle.clues[clueIndex]!.cell;
      draftRef.current = rectFromCorners(seed, cellFromCoord(coord, cols), cols);
      schedulePaint();
    },
    [cols, puzzle, schedulePaint],
  );

  const endDrag = useCallback(() => {
    const clueIndex = dragClueRef.current;
    const draft = draftRef.current;
    dragClueRef.current = null;
    draftRef.current = null;
    schedulePaint();
    if (clueIndex == null || !draft) return;
    acceptSet(clueIndex, draft);
  }, [acceptSet, schedulePaint]);

  const clearPathRef = useRef<() => void>(() => undefined);
  const { pointerHandlers, clearPath } = usePointerInput({
    getCellRects: () => rectsRef.current,
    snapTolerance: assistive ? 20 : 12,
    disabled: solved,
    // Free rectangle drag — any cell may be the opposite corner.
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

  const revealRegions = useMemo(() => {
    if (!revealSolution || !solution || typeof solution !== 'object') return null;
    const regions = (solution as { regions?: readonly Rect[] }).regions;
    return regions ?? null;
  }, [revealSolution, solution]);

  const renderCell = useCallback(
    (row: number, col: number) => {
      const cell = toCell(row, col, cols);
      const clueIndex = clueIndexAt(puzzle, cell);
      const owner = cellOwner.get(cell);
      const selected = playState.selected;
      const color =
        owner != null ? regionColor(owner) : clueIndex >= 0 ? regionColor(clueIndex) : undefined;
      const hatch = owner != null ? hatchFor(owner) : clueIndex >= 0 ? hatchFor(clueIndex) : null;
      const clue = clueIndex >= 0 ? puzzle.clues[clueIndex]! : null;
      const isSeed = clue != null;
      const isSelected = selected != null && (selected === clueIndex || selected === owner);

      return (
        <div
          className={[
            'patches-cell',
            isSeed ? 'patches-cell--seed' : '',
            isSelected ? 'patches-cell--selected' : '',
            hatch ? `patches-cell--hatch-${hatch}` : '',
          ]
            .filter(Boolean)
            .join(' ')}
          data-cell={`${row},${col}`}
          data-clue={clueIndex >= 0 ? String(clueIndex) : undefined}
          style={
            color
              ? {
                  ['--patches-region' as string]: color,
                  background: owner != null ? lightFill(color) : undefined,
                }
              : undefined
          }
          aria-label={
            clue
              ? `Seed ${clueCaption(clue.size, clue.shape)}${
                  clue.size != null ? `, size ${clue.size}` : ''
                }, ${clue.shape}`
              : owner != null
                ? `Region ${owner + 1}`
                : `Cell ${row + 1}, ${col + 1}`
          }
        >
          {clue ? (
            <span className="patches-cell__label" data-seed={clueIndex}>
              {clueCaption(clue.size, clue.shape)}
            </span>
          ) : null}
        </div>
      );
    },
    [puzzle, cols, cellOwner, playState.selected],
  );

  const cellSurface = useCallback(
    (row: number, col: number) => {
      if (!revealRegions) return undefined;
      for (let i = 0; i < revealRegions.length; i++) {
        const rect = revealRegions[i]!;
        if (row >= rect.r0 && row <= rect.r1 && col >= rect.c0 && col <= rect.c1) {
          return lightFill(regionColor(i));
        }
      }
      return undefined;
    },
    [revealRegions],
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
      style={{ position: 'relative' }}
    >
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
        {...(revealRegions ? { cellSurface, pathUnderContent: true as const } : {})}
      />
      <canvas
        ref={overlayRef}
        className="patches-board__overlay"
        aria-hidden
        style={{
          position: 'absolute',
          left: '50%',
          top: 0,
          transform: 'translateX(-50%)',
          pointerEvents: 'none',
          zIndex: 2,
        }}
      />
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
