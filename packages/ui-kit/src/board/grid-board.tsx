import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import type { CellCoord } from '../input/pointer-path.js';
import type { CellRect } from '../input/pointer-path.js';

export interface GridBoardProps {
  rows: number;
  cols: number;
  path: readonly CellCoord[];
  renderCell: (row: number, col: number) => ReactNode;
  onRectsChange?: (rects: readonly CellRect[]) => void;
  pointerHandlers?: {
    onPointerDown: (e: React.PointerEvent) => void;
    onPointerMove: (e: React.PointerEvent) => void;
    onPointerUp: (e: React.PointerEvent) => void;
    onPointerCancel: (e: React.PointerEvent) => void;
  };
  className?: string;
  'aria-label'?: string;
}

export function GridBoard({
  rows,
  cols,
  path,
  renderCell,
  onRectsChange,
  pointerHandlers,
  className = '',
  'aria-label': ariaLabel = 'Puzzle board',
}: GridBoardProps) {
  const boardRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pathRef = useRef(path);
  const rectsRef = useRef<CellRect[]>([]);
  const rafRef = useRef<number | null>(null);

  pathRef.current = path;

  useLayoutEffect(() => {
    const board = boardRef.current;
    if (!board) return;

    const measure = () => {
      const cells = board.querySelectorAll<HTMLElement>('[data-cell]');
      const boardRect = board.getBoundingClientRect();
      const rects: CellRect[] = [];
      cells.forEach((el) => {
        const row = Number(el.dataset.row);
        const col = Number(el.dataset.col);
        const r = el.getBoundingClientRect();
        rects.push({
          row,
          col,
          x: r.left - boardRect.left,
          y: r.top - boardRect.top,
          size: r.width,
        });
      });
      rectsRef.current = rects;
      onRectsChange?.(rects);
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(board);
    return () => ro.disconnect();
  }, [rows, cols, onRectsChange]);

  useEffect(() => {
    const draw = () => {
      const canvas = canvasRef.current;
      const board = boardRef.current;
      if (!canvas || !board) return;

      const dpr = window.devicePixelRatio || 1;
      const { width, height } = board.getBoundingClientRect();
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const currentPath = pathRef.current;
      if (currentPath.length < 2) return;

      const centers = currentPath
        .map((cell) => rectsRef.current.find((r) => r.row === cell.row && r.col === cell.col))
        .filter((r): r is CellRect => r !== undefined)
        .map((r) => ({ x: r.x + r.size / 2, y: r.y + r.size / 2 }));

      if (centers.length < 2) return;

      const traceColor =
        getComputedStyle(board).getPropertyValue('--encore-cell-trace').trim() || '#2563eb';
      ctx.strokeStyle = traceColor;
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(centers[0]!.x, centers[0]!.y);
      for (let i = 1; i < centers.length; i++) {
        ctx.lineTo(centers[i]!.x, centers[i]!.y);
      }
      ctx.stroke();
    };

    const schedule = () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        draw();
      });
    };

    schedule();
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [path, rows, cols]);

  return (
    <div
      ref={boardRef}
      className={`encore-board relative grid gap-1 ${className}`}
      style={{
        gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
        gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
        aspectRatio: '1 / 1',
        width: 'min(100vw - 2rem, calc(100dvh - 14rem))',
        maxHeight: 'min(100vw - 2rem, calc(100dvh - 14rem))',
      }}
      role="grid"
      aria-label={ariaLabel}
      {...pointerHandlers}
    >
      {Array.from({ length: rows }, (_, row) =>
        Array.from({ length: cols }, (_, col) => (
          <div
            key={`${row}-${col}`}
            data-cell
            data-row={row}
            data-col={col}
            role="gridcell"
            className="min-h-[44px] min-w-[44px] aspect-square"
          >
            {renderCell(row, col)}
          </div>
        )),
      )}
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0" aria-hidden="true" />
    </div>
  );
}
