import {
  isStuck,
  isWildcard,
  legalTargets,
  tileLabel,
  tilesLeft,
  type MeldMove,
  type MeldPlayState,
  type MeldPuzzle,
  type MeldTile,
} from '@encore/game-meld';
import { GridBoard, usePointerInput, type CellRect } from '@encore/ui-kit';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useGridKeyboard } from './use-grid-keyboard.js';
import './meld-board.css';

export interface MeldBoardProps {
  puzzle: MeldPuzzle;
  playState: MeldPlayState;
  onMove: (move: MeldMove) => boolean | void;
  onUndo: () => void;
  solved: boolean;
  compact?: boolean;
  assistive?: boolean;
  onHelpVisibilityChange?: (open: boolean) => void;
  solution?: unknown;
  revealSolution?: boolean;
}

function spokenTile(tile: MeldTile): string {
  if (tile.kind === 'number') return String(tile.value);
  if (tile.kind === 'add') return `plus ${tile.value}`;
  return `times ${tile.value}`;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function MeldBoard({
  puzzle,
  playState,
  onMove,
  solved,
  compact,
  assistive,
}: MeldBoardProps) {
  const size = puzzle.size;
  const [focus, setFocus] = useState(0);
  const [lifted, setLifted] = useState<number | null>(null);
  const rectsRef = useRef<readonly CellRect[]>([]);
  const ghostRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef<number | null>(null);
  const playRef = useRef(playState);
  playRef.current = playState;
  const dragRef = useRef<{
    from: number;
    label: string;
    wildcard: boolean;
    x: number;
    y: number;
    originX: number | null;
    originY: number | null;
    moved: boolean;
  } | null>(null);

  const keyboard = useGridKeyboard(size, size, setFocus);
  const targets = useMemo(() => {
    if (playState.selected == null) return new Set<number>();
    return new Set(legalTargets(size, playState.cells, playState.selected));
  }, [playState.cells, playState.selected, size]);
  const stuck = !solved && isStuck(playState);
  const left = tilesLeft(playState);

  const paintGhost = useCallback(() => {
    const canvas = ghostRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const width = Math.max(1, Math.floor(rect.width * dpr));
    const height = Math.max(1, Math.floor(rect.height * dpr));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);
    const drag = dragRef.current;
    if (!drag?.moved || !drag.label) return;
    const styles = getComputedStyle(canvas);
    const ink = styles.getPropertyValue('--encore-ink').trim() || '#1a1d2e';
    const surface = styles.getPropertyValue('--encore-surface').trim() || '#ffffff';
    const accent = styles.getPropertyValue('--encore-accent').trim() || '#2f6fed';
    const tile = Math.max(36, Math.min(rect.width, rect.height) / Math.max(size, 3));
    const x = drag.x - tile / 2;
    const y = drag.y - tile / 2 - 10;
    ctx.globalAlpha = 0.94;
    ctx.fillStyle = surface;
    ctx.strokeStyle = drag.wildcard ? accent : ink;
    ctx.lineWidth = 2;
    roundRect(ctx, x, y, tile, tile, 8);
    ctx.fill();
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = drag.wildcard ? accent : ink;
    ctx.font = `700 ${Math.floor(tile * 0.38)}px "Source Sans 3", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(drag.label, x + tile / 2, y + tile / 2);
  }, [size]);

  const scheduleGhost = useCallback(() => {
    if (rafRef.current != null) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      paintGhost();
    });
  }, [paintGhost]);

  useEffect(
    () => () => {
      if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
    },
    [],
  );

  const activate = useCallback(
    (cell: number) => {
      if (solved) return;
      const state = playRef.current;
      const selected = state.selected;
      if (
        selected != null &&
        selected !== cell &&
        legalTargets(size, state.cells, selected).includes(cell)
      ) {
        onMove({ type: 'merge', from: selected, to: cell });
        setFocus(cell);
        return;
      }
      if (state.cells[cell]) {
        onMove({ type: 'select', cell });
        setFocus(cell);
        return;
      }
      onMove({ type: 'clearSelection' });
    },
    [onMove, size, solved],
  );

  const clearDrag = useCallback(() => {
    dragRef.current = null;
    setLifted(null);
    scheduleGhost();
  }, [scheduleGhost]);

  const { pointerHandlers } = usePointerInput({
    getCellRects: () => rectsRef.current,
    disabled: solved,
    trackPath: false,
    onCellPress: (coord) => {
      const from = coord.row * size + coord.col;
      const tile = playRef.current.cells[from];
      dragRef.current = {
        from,
        label: tile ? tileLabel(tile) : '',
        wildcard: tile ? isWildcard(tile) : false,
        x: 0,
        y: 0,
        originX: null,
        originY: null,
        moved: false,
      };
    },
    onDragMove: (event) => {
      const drag = dragRef.current;
      const canvas = ghostRef.current;
      if (!drag || !canvas || !drag.label) return;
      const rect = canvas.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      if (drag.originX == null || drag.originY == null) {
        drag.originX = x;
        drag.originY = y;
        return;
      }
      if (!drag.moved) {
        const dx = x - drag.originX;
        const dy = y - drag.originY;
        if (dx * dx + dy * dy < 16) return;
        drag.moved = true;
        setLifted(drag.from);
      }
      drag.x = x;
      drag.y = y;
      scheduleGhost();
    },
    onCellRelease: (coord) => {
      const drag = dragRef.current;
      const from = drag?.from;
      const moved = drag?.moved === true;
      clearDrag();
      if (solved || from == null) return;
      const to = coord.row * size + coord.col;
      if (moved && to !== from && playRef.current.cells[from]) {
        onMove({ type: 'merge', from, to });
        setFocus(to);
        return;
      }
      activate(to);
    },
  });

  const onRectsChange = useCallback((rects: readonly CellRect[]) => {
    rectsRef.current = rects;
  }, []);

  const status = solved ? 'Solved' : stuck ? 'No moves left - try Undo.' : `${left} tiles left`;

  return (
    <div
      ref={keyboard.ref}
      className={`meld-board${compact ? ' meld-board--compact' : ''}${assistive ? ' meld-board--assistive' : ''}`}
    >
      <div className="meld-board__stage">
        <GridBoard
          rows={size}
          cols={size}
          path={[]}
          className="meld-board__grid"
          aria-label="Meld puzzle board"
          onRectsChange={onRectsChange}
          pointerHandlers={pointerHandlers}
          renderCell={(row, col) => {
            const cell = row * size + col;
            const tile = playState.cells[cell];
            const selected = playState.selected === cell;
            const target = targets.has(cell);
            const label = tile ? spokenTile(tile) : 'empty';
            return (
              <button
                type="button"
                data-grid-cell={cell}
                tabIndex={focus === cell ? 0 : -1}
                aria-label={`Row ${row + 1}, column ${col + 1}, ${label}${selected ? ', selected' : ''}${target ? ', can merge' : ''}`}
                aria-pressed={selected}
                className={[
                  'meld-cell',
                  'encore-focus-ring',
                  tile ? '' : 'meld-cell--empty',
                  tile && isWildcard(tile) ? 'meld-cell--wildcard' : '',
                  selected ? 'meld-cell--selected' : '',
                  target ? 'meld-cell--target' : '',
                  lifted === cell ? 'meld-cell--lifted' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onKeyDown={(event) => {
                  if (event.altKey || event.ctrlKey || event.metaKey) return;
                  if (keyboard.navigate(event, cell) || solved) return;
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    activate(cell);
                  }
                }}
              >
                {tile ? tileLabel(tile) : ''}
              </button>
            );
          }}
        />
        <canvas ref={ghostRef} className="meld-ghost" aria-hidden="true" />
      </div>
      <p className="meld-status" aria-hidden="true">
        {stuck ? 'No moves left - try Undo.' : solved ? 'One tile' : `${left} tiles left`}
      </p>
      <span className="sr-only" aria-live="polite">
        {status}
      </span>
    </div>
  );
}
