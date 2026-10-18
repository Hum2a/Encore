import type { QuiltMove, QuiltPlayState, QuiltPuzzle, Rect, ShapeClass } from '@encore/game-quilt';
import {
  fromCell,
  matchesClue,
  rectArea,
  rectFromCorners,
  rectsOverlap,
  resizeRectToward,
  toCell,
} from '@encore/game-quilt';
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
import './quilt-day.css';

/** Encore-owned seed palette (reference mechanic only - own hues). */
export const QUILT_REGION_COLORS = [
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

/** Local shade-by-clue preference. Absent or any other value stays off. */
export const QUILT_SHADE_KEY = 'encore:quilt-shade';
/** Set to `dismissed` after the first-run coach is closed. */
export const QUILT_COACH_KEY = 'encore:quilt-coach';

export const QUILT_COACH_COPY = {
  rectangle: 'Drag from a seed to place one rectangle.',
  overlap: 'Rectangles cannot share a cell.',
} as const;

export type QuiltCoachStep = keyof typeof QUILT_COACH_COPY;
export type QuiltArrowKey = 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight';

export interface QuiltBoardProps {
  puzzle: QuiltPuzzle;
  playState: QuiltPlayState;
  onMove: (move: QuiltMove) => boolean | void;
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

export function readQuiltShade(getItem: (key: string) => string | null): boolean {
  return getItem(QUILT_SHADE_KEY) === 'on';
}

export function readQuiltCoachDismissed(getItem: (key: string) => string | null): boolean {
  return getItem(QUILT_COACH_KEY) === 'dismissed';
}

export function quiltCoachStep(dismissed: boolean, placedCount: number): QuiltCoachStep | null {
  if (dismissed) return null;
  return placedCount > 0 ? 'overlap' : 'rectangle';
}

/** Names the 1-based clue when the live area misses the size clue. */
export function quiltAreaReadout(clueNumber: number, area: number, size: number | null): string {
  if (size == null) return `Clue ${clueNumber}: area ${area}`;
  if (area > size) return `Clue ${clueNumber} is too big (${area} of ${size})`;
  if (area < size) return `Clue ${clueNumber} is too small (${area} of ${size})`;
  return `Clue ${clueNumber}: ${area} of ${size}`;
}

/**
 * Share grid of block areas. Empty cells are `-`.
 * Rect corners are omitted so the text is not a solution coordinate list.
 */
export function quiltShareGrid(
  rows: number,
  cols: number,
  regions: readonly (Rect | null)[],
): string {
  const lines: string[] = [];
  for (let r = 0; r < rows; r++) {
    const parts: string[] = [];
    for (let c = 0; c < cols; c++) {
      let mark = '-';
      for (let i = 0; i < regions.length; i++) {
        const rect = regions[i];
        if (!rect) continue;
        if (r >= rect.r0 && r <= rect.r1 && c >= rect.c0 && c <= rect.c1) {
          mark = String(rectArea(rect));
          break;
        }
      }
      parts.push(mark);
    }
    lines.push(parts.join(' '));
  }
  return lines.join('\n');
}

/** Cells the draft shares with any other placed rectangle. */
export function quiltSharedCells(
  draft: Rect,
  regions: readonly (Rect | null)[],
  except: number,
): CellCoord[] {
  const cells: CellCoord[] = [];
  for (let i = 0; i < regions.length; i++) {
    if (i === except) continue;
    const other = regions[i];
    if (!other || !rectsOverlap(draft, other)) continue;
    const r0 = Math.max(draft.r0, other.r0);
    const c0 = Math.max(draft.c0, other.c0);
    const r1 = Math.min(draft.r1, other.r1);
    const c1 = Math.min(draft.c1, other.c1);
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) cells.push({ row: r, col: c });
    }
  }
  return cells;
}

export function moveAnchor(
  anchor: CellCoord,
  key: QuiltArrowKey,
  rows: number,
  cols: number,
): CellCoord {
  let { row, col } = anchor;
  if (key === 'ArrowUp') row -= 1;
  else if (key === 'ArrowDown') row += 1;
  else if (key === 'ArrowLeft') col -= 1;
  else col += 1;
  return {
    row: Math.max(0, Math.min(rows - 1, row)),
    col: Math.max(0, Math.min(cols - 1, col)),
  };
}

/** First tap on a placed rectangle selects it. A second tap, with no drag, clears it. */
export function quiltTapAction(input: {
  moved: boolean;
  hadRect: boolean;
  wasSelected: boolean;
}): 'clear' | 'keep' | 'stamp' {
  if (!input.moved && input.hadRect && input.wasSelected) return 'clear';
  if (!input.moved && input.hadRect) return 'keep';
  return 'stamp';
}

function cellFromCoord(coord: CellCoord, cols: number): number {
  return toCell(coord.row, coord.col, cols);
}

function clueIndexAt(puzzle: QuiltPuzzle, cell: number): number {
  return puzzle.clues.findIndex((c) => c.cell === cell);
}

function regionColor(index: number): string {
  return QUILT_REGION_COLORS[index % QUILT_REGION_COLORS.length]!;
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

function shapeChip(shape: ShapeClass): string {
  if (shape === 'square') return 'Sq';
  if (shape === 'wide') return 'Wide';
  if (shape === 'tall') return 'Tall';
  return 'Any';
}

function storageGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function storageSet(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* private mode */
  }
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

let hatchCanvas: HTMLCanvasElement | null = null;

function hatchPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  if (!hatchCanvas) {
    hatchCanvas = document.createElement('canvas');
    hatchCanvas.width = 8;
    hatchCanvas.height = 8;
    const tile = hatchCanvas.getContext('2d');
    if (!tile) return null;
    tile.strokeStyle = '#1c1917';
    tile.lineWidth = 1.5;
    tile.beginPath();
    tile.moveTo(0, 8);
    tile.lineTo(8, 0);
    tile.moveTo(-1, 1);
    tile.lineTo(1, -1);
    tile.stroke();
  }
  return ctx.createPattern(hatchCanvas, 'repeat');
}

/** Shared cells get a hatch, not a solid red fill. */
function paintShared(
  ctx: CanvasRenderingContext2D,
  rects: readonly CellRect[],
  cells: readonly CellCoord[],
) {
  if (cells.length === 0) return;
  const pattern = hatchPattern(ctx);
  for (const cell of cells) {
    const box = rects.find((x) => x.row === cell.row && x.col === cell.col);
    if (!box) continue;
    const x = box.x + 2;
    const y = box.y + 2;
    const size = Math.max(0, box.size - 4);
    ctx.save();
    if (pattern) {
      ctx.fillStyle = pattern;
      ctx.fillRect(x, y, size, size);
    }
    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 2;
    ctx.setLineDash([2, 3]);
    ctx.strokeRect(x, y, size, size);
    ctx.restore();
  }
}

function isArrowKey(key: string): key is QuiltArrowKey {
  return key === 'ArrowUp' || key === 'ArrowDown' || key === 'ArrowLeft' || key === 'ArrowRight';
}

export function QuiltBoard({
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
  haptics = true,
  illegalShake = true,
  sfx,
}: QuiltBoardProps) {
  const { rows, cols } = puzzle;
  const rectsRef = useRef<CellRect[]>([]);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const boardWrapRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLParagraphElement>(null);
  const [shake, setShake] = useState(false);
  const [focusSeed, setFocusSeed] = useState(0);
  const [shade, setShade] = useState(() => readQuiltShade(storageGet));
  const [coachDismissed, setCoachDismissed] = useState(() => readQuiltCoachDismissed(storageGet));
  const [kbAnchor, setKbAnchor] = useState(false);
  const playStateRef = useRef(playState);
  playStateRef.current = playState;
  const draftRef = useRef<Rect | null>(null);
  const dragClueRef = useRef<number | null>(null);
  /** When set, drag resizes an existing placement; otherwise grow from seed. */
  const resizeBaseRef = useRef<Rect | null>(null);
  const movedRef = useRef(false);
  const tapWasSelectedRef = useRef(false);
  const kbAnchorRef = useRef(false);
  const anchorRef = useRef<CellCoord | null>(null);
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

  const setAnchorMode = useCallback((on: boolean) => {
    kbAnchorRef.current = on;
    setKbAnchor(on);
    if (!on) anchorRef.current = null;
  }, []);

  useEffect(() => {
    if (shakeToken > 0 && illegalShake) {
      setShake(true);
      window.setTimeout(() => setShake(false), 300);
    }
  }, [shakeToken, illegalShake]);

  const syncReadout = useCallback(() => {
    const el = previewRef.current;
    if (!el) return;
    const draft = draftRef.current;
    const clueIndex = dragClueRef.current ?? playStateRef.current.selected;
    if (draft && clueIndex != null) {
      const clue = puzzle.clues[clueIndex];
      el.textContent = clue ? quiltAreaReadout(clueIndex + 1, rectArea(draft), clue.size) : '';
      return;
    }
    const regions = playStateRef.current.regions;
    for (let i = 0; i < regions.length; i++) {
      const rect = regions[i];
      const clue = puzzle.clues[i];
      if (!rect || !clue || clue.size == null) continue;
      if (rectArea(rect) !== clue.size) {
        el.textContent = quiltAreaReadout(i + 1, rectArea(rect), clue.size);
        return;
      }
    }
    el.textContent = kbAnchorRef.current ? 'Arrow the anchor, Enter to stamp' : '';
  }, [puzzle.clues]);

  const paintOverlay = useCallback(() => {
    syncReadout();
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
    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = canvas.getContext('2d');
    } catch {
      return;
    }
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
      const shared = quiltSharedCells(draft, state.regions, clueIndex);
      paintShared(ctx, rects, shared);
      wrap.dataset.quiltConflict = shared.length > 0 ? 'hatch' : '';
    } else if (wrap.dataset.quiltConflict) {
      wrap.dataset.quiltConflict = '';
    }
  }, [cols, puzzle.clues, revealSolution, solution, syncReadout]);

  const schedulePaint = useCallback(() => {
    if (rafRef.current != null) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      paintOverlay();
    });
  }, [paintOverlay]);

  useEffect(() => {
    schedulePaint();
  }, [playState.regions, playState.selected, schedulePaint]);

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
      setAnchorMode(false);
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
        tapWasSelectedRef.current = false;
        onMove({ type: 'select', clueIndex: selected });
        dragClueRef.current = selected;
        resizeBaseRef.current = existing;
        draftRef.current = existing ?? rectFromCorners(seed, cell, cols);
        schedulePaint();
        return;
      }

      const existing = state.regions[clueIndex] ?? null;
      tapWasSelectedRef.current = existing != null && state.selected === clueIndex;
      onMove({ type: 'select', clueIndex });
      dragClueRef.current = clueIndex;
      resizeBaseRef.current = existing;
      // Keep current patch while editing; only start as a seed cell when empty.
      draftRef.current =
        existing ?? ({ r0: coord.row, c0: coord.col, r1: coord.row, c1: coord.col } satisfies Rect);
      schedulePaint();
    },
    [cols, onMove, puzzle, schedulePaint, setAnchorMode],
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
    const wasSelected = tapWasSelectedRef.current;
    dragClueRef.current = null;
    draftRef.current = null;
    resizeBaseRef.current = null;
    movedRef.current = false;
    tapWasSelectedRef.current = false;
    schedulePaint();
    if (clueIndex == null || !draft) return;
    const action = quiltTapAction({ moved, hadRect: prior != null, wasSelected });
    if (action === 'clear') {
      onMove({ type: 'clear', clueIndex });
      playSfx('undo');
      return;
    }
    if (action === 'keep') return;
    acceptSet(clueIndex, draft);
  }, [acceptSet, onMove, playSfx, schedulePaint]);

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
      const target = e.target as HTMLElement | null;
      if (target?.closest('.quilt-day__tools, .quilt-day__coach')) return;
      const n = puzzle.clues.length;
      if (n === 0) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        dragClueRef.current = null;
        draftRef.current = null;
        setAnchorMode(false);
        schedulePaint();
        return;
      }

      if (kbAnchorRef.current && isArrowKey(e.key)) {
        e.preventDefault();
        const clueIndex = playStateRef.current.selected ?? focusSeed;
        const clue = puzzle.clues[clueIndex];
        if (!clue) return;
        const seed = fromCell(clue.cell, cols);
        const current = anchorRef.current ?? seed;
        const next = moveAnchor(current, e.key, rows, cols);
        anchorRef.current = next;
        dragClueRef.current = clueIndex;
        draftRef.current = rectFromCorners(clue.cell, toCell(next.row, next.col, cols), cols);
        schedulePaint();
        return;
      }

      if (kbAnchorRef.current && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        const clueIndex = playStateRef.current.selected ?? focusSeed;
        const draft = draftRef.current;
        dragClueRef.current = null;
        draftRef.current = null;
        setAnchorMode(false);
        schedulePaint();
        if (draft) acceptSet(clueIndex, draft);
        return;
      }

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
        const clueIndex = focusSeed;
        const clue = puzzle.clues[clueIndex];
        if (!clue) return;
        onMove({ type: 'select', clueIndex });
        const existing = playStateRef.current.regions[clueIndex];
        const seed = fromCell(clue.cell, cols);
        const anchor = existing ? { row: existing.r1, col: existing.c1 } : seed;
        anchorRef.current = anchor;
        dragClueRef.current = clueIndex;
        draftRef.current = existing ?? {
          r0: seed.row,
          c0: seed.col,
          r1: seed.row,
          c1: seed.col,
        };
        setAnchorMode(true);
        schedulePaint();
        return;
      }
      if (
        e.key === 'Backspace' ||
        e.key === 'Delete' ||
        (e.key === 'c' && (e.metaKey || e.ctrlKey))
      ) {
        e.preventDefault();
        dragClueRef.current = null;
        draftRef.current = null;
        setAnchorMode(false);
        const idx = playStateRef.current.selected ?? focusSeed;
        onMove({ type: 'clear', clueIndex: idx });
        schedulePaint();
      }
    },
    [solved, puzzle.clues, focusSeed, onMove, cols, rows, acceptSet, schedulePaint, setAnchorMode],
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
      const shaded = shade && (owner != null || clueIndex >= 0);

      return (
        <div
          className={[
            'quilt-cell',
            clue ? 'quilt-cell--seed' : '',
            isSelected ? 'quilt-cell--selected' : '',
            isFocusSeed ? 'quilt-cell--focus' : '',
            owner != null ? 'quilt-cell--filled' : '',
            shaded ? 'quilt-cell--shade' : '',
          ]
            .filter(Boolean)
            .join(' ')}
          data-cell={`${row},${col}`}
          data-clue={clueIndex >= 0 ? String(clueIndex) : undefined}
          tabIndex={clue && isFocusSeed ? 0 : -1}
          role={clue ? 'button' : undefined}
          style={color ? { ['--quilt-region' as string]: color } : undefined}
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
                'quilt-seed',
                `quilt-seed--${clue.shape}`,
                clue.size == null ? 'quilt-seed--shape-only' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              data-seed={clueIndex}
              style={{ background: color }}
            >
              {clue.size != null ? <span className="quilt-seed__size">{clue.size}</span> : null}
            </span>
          ) : null}
        </div>
      );
    },
    [puzzle, cols, cellOwner, playState.selected, focusSeed, shade],
  );

  const placedCount = playState.regions.filter(Boolean).length;
  const coachStep = quiltCoachStep(coachDismissed, placedCount);
  const shareGrid = useMemo(
    () => quiltShareGrid(rows, cols, playState.regions),
    [rows, cols, playState.regions],
  );

  return (
    <div
      ref={boardWrapRef}
      className={[
        'quilt-board',
        'quilt-day',
        shake ? 'encore-shake' : '',
        solved ? 'quilt-board--solved' : '',
        kbAnchor ? 'quilt-day--anchor' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      data-quilt-shade={shade ? 'on' : 'off'}
      onKeyDown={onBoardKeyDown}
    >
      {coachStep ? (
        <div className="quilt-day__coach" role="status">
          <p className="quilt-day__coach-step">{coachStep === 'rectangle' ? '1 of 2' : '2 of 2'}</p>
          <p>{QUILT_COACH_COPY[coachStep]}</p>
          <button
            type="button"
            className="quilt-day__coach-dismiss encore-focus-ring"
            onClick={() => {
              storageSet(QUILT_COACH_KEY, 'dismissed');
              setCoachDismissed(true);
            }}
          >
            Got it
          </button>
        </div>
      ) : null}

      <div className="quilt-board__stage">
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
          aria-label="Quilt puzzle board"
          className="quilt-board__grid"
        />
        <canvas ref={overlayRef} className="quilt-board__overlay" aria-hidden />
      </div>

      <p ref={previewRef} className="quilt-day__preview" aria-live="polite" />
      <p className="quilt-day__keys">
        {kbAnchor
          ? 'Arrow the anchor, Enter to stamp'
          : 'Focus a clue and press Enter to resize. Use arrows, then Enter to place. Escape cancels.'}
      </p>

      <div className="quilt-day__tray" role="listbox" aria-label="Clues">
        {puzzle.clues.map((clue, i) => {
          const placed = playState.regions[i] != null;
          return (
            <button
              key={i}
              type="button"
              role="option"
              aria-selected={playState.selected === i}
              onFocus={() => setFocusSeed(i)}
              className={[
                'quilt-day__chip',
                'encore-focus-ring',
                placed ? 'quilt-day__chip--placed' : '',
                playState.selected === i ? 'quilt-day__chip--selected' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              style={{ ['--quilt-region' as string]: regionColor(i) }}
              onClick={() => {
                onMove({ type: 'select', clueIndex: i });
                setFocusSeed(i);
              }}
            >
              <span className="quilt-day__chip-swatch" aria-hidden />
              <span>
                {i + 1}
                {clue.size != null ? `: ${clue.size}` : `: ${shapeChip(clue.shape)}`}
              </span>
            </button>
          );
        })}
      </div>

      <div className="quilt-day__tools">
        {!compact && (
          <button
            type="button"
            className="quilt-day__undo encore-focus-ring"
            onClick={() => onUndo()}
            disabled={solved || playState.history.length === 0}
          >
            Undo
          </button>
        )}
        <label className="quilt-day__shade">
          <input
            type="checkbox"
            checked={shade}
            onChange={(event) => {
              const next = event.target.checked;
              setShade(next);
              storageSet(QUILT_SHADE_KEY, next ? 'on' : 'off');
            }}
          />
          Shade by clue
        </label>
      </div>

      <div className="quilt-legend" aria-label="Shape key">
        <p className="quilt-legend__lead">Complete each shape to fill the grid</p>
        <ul className="quilt-legend__list">
          <li>
            <span className="quilt-legend__icon quilt-legend__icon--square" aria-hidden />
            Square
          </li>
          <li>
            <span className="quilt-legend__icon quilt-legend__icon--tall" aria-hidden />
            Tall
          </li>
          <li>
            <span className="quilt-legend__icon quilt-legend__icon--wide" aria-hidden />
            Wide
          </li>
          <li>
            <span className="quilt-legend__icon quilt-legend__icon--any" aria-hidden />
            Any
          </li>
        </ul>
        <p className="quilt-legend__note">If a shape has a number, it must be that size.</p>
      </div>

      <div className="quilt-day__status">
        {!compact ? (
          <p className="quilt-board__status" aria-live="polite">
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
        {placedCount > 0 ? (
          <pre className="quilt-day__share" aria-label="Share block sizes">
            {shareGrid}
          </pre>
        ) : null}
      </div>
    </div>
  );
}
