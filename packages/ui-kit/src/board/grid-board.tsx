import { useEffect, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react';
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
  /** Optional thicker path stroke (default 4). */
  pathStrokeWidth?: number;
  /** Path stroke style; also reads --encore-cell-trace-dash / --encore-cell-trace-glow. */
  pathStrokeStyle?: 'solid' | 'dashed' | 'glow';
  /** Drawn under the main path (e.g. developer solution peek). */
  ghostPath?: readonly CellCoord[];
}

function pathCenters(
  cells: readonly CellCoord[],
  rects: readonly CellRect[],
): { x: number; y: number }[] {
  return cells
    .map((cell) => rects.find((r) => r.row === cell.row && r.col === cell.col))
    .filter((r): r is CellRect => r !== undefined && r.size > 1)
    .map((r) => ({ x: r.x + r.size / 2, y: r.y + r.size / 2 }));
}

/**
 * Single square playfield: DOM cell layer + canvas path layer share the same box.
 * Layout uses inline styles (not Tailwind) so it works from any package.
 */
export function GridBoard({
  rows,
  cols,
  path,
  renderCell,
  onRectsChange,
  pointerHandlers,
  className = '',
  'aria-label': ariaLabel = 'Puzzle board',
  pathStrokeWidth = 4,
  pathStrokeStyle = 'solid',
  ghostPath,
}: GridBoardProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pathRef = useRef(path);
  const ghostRef = useRef(ghostPath);
  const rectsRef = useRef<CellRect[]>([]);
  const rafRef = useRef<number | null>(null);
  const sizeRef = useRef(0);

  pathRef.current = path;
  ghostRef.current = ghostPath;

  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    const board = boardRef.current;
    if (!wrap || !board) return;

    const measure = () => {
      const parent = wrap.parentElement;
      const parentWidth = parent?.clientWidth || wrap.clientWidth || 320;
      const maxByViewport = Math.min(window.innerWidth - 32, window.innerHeight - 220);
      const size = Math.max(200, Math.floor(Math.min(parentWidth, maxByViewport, 420)));
      sizeRef.current = size;
      wrap.style.width = `${size}px`;
      wrap.style.height = `${size}px`;

      const cellSize = (size - (cols - 1) * 1) / cols;
      const rects: CellRect[] = [];
      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          rects.push({
            row,
            col,
            x: col * (cellSize + 1),
            y: row * (cellSize + 1),
            size: cellSize,
          });
        }
      }
      rectsRef.current = rects;
      onRectsChange?.(rects);
    };

    measure();
    const ro = new ResizeObserver(measure);
    if (wrap.parentElement) ro.observe(wrap.parentElement);
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [rows, cols, onRectsChange]);

  useEffect(() => {
    const draw = () => {
      const canvas = canvasRef.current;
      const wrap = wrapRef.current;
      if (!canvas || !wrap) return;

      const size = sizeRef.current || wrap.clientWidth;
      if (size < 8) return;

      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.floor(size * dpr);
      canvas.height = Math.floor(size * dpr);
      canvas.style.width = `${size}px`;
      canvas.style.height = `${size}px`;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);

      const ghost = ghostRef.current;
      if (ghost && ghost.length >= 2) {
        const ghostCenters = pathCenters(ghost, rectsRef.current);
        if (ghostCenters.length >= 2) {
          const muted =
            getComputedStyle(wrap).getPropertyValue('--encore-muted').trim() || '#5c6578';
          ctx.strokeStyle = muted;
          ctx.globalAlpha = 0.55;
          ctx.lineWidth = Math.max(2, pathStrokeWidth - 2);
          ctx.setLineDash([6, 5]);
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.moveTo(ghostCenters[0]!.x, ghostCenters[0]!.y);
          for (let i = 1; i < ghostCenters.length; i++) {
            ctx.lineTo(ghostCenters[i]!.x, ghostCenters[i]!.y);
          }
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.globalAlpha = 1;
        }
      }

      const currentPath = pathRef.current;
      if (currentPath.length < 2) return;

      const centers = pathCenters(currentPath, rectsRef.current);
      if (centers.length < 2) return;

      const styles = getComputedStyle(wrap);
      const traceColor = styles.getPropertyValue('--encore-cell-trace').trim() || '#1a1d2e';
      const dashRaw = styles.getPropertyValue('--encore-cell-trace-dash').trim();
      const glowRaw = styles.getPropertyValue('--encore-cell-trace-glow').trim();
      const dashParts =
        pathStrokeStyle === 'dashed' || (dashRaw && dashRaw !== '0')
          ? dashRaw
              .split(/\s+/)
              .map((n) => Number(n))
              .filter((n) => Number.isFinite(n) && n > 0)
          : [];
      const glow =
        pathStrokeStyle === 'glow' || Number(glowRaw) > 0
          ? Math.max(Number(glowRaw) || 10, 6)
          : 0;

      ctx.strokeStyle = traceColor;
      ctx.lineWidth = pathStrokeWidth;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (dashParts.length >= 2) ctx.setLineDash(dashParts);
      else ctx.setLineDash([]);
      if (glow > 0) {
        ctx.shadowColor = traceColor;
        ctx.shadowBlur = glow;
      } else {
        ctx.shadowBlur = 0;
      }
      ctx.beginPath();
      ctx.moveTo(centers[0]!.x, centers[0]!.y);
      for (let i = 1; i < centers.length; i++) {
        ctx.lineTo(centers[i]!.x, centers[i]!.y);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.shadowBlur = 0;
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
  }, [path, ghostPath, rows, cols, pathStrokeWidth, pathStrokeStyle]);

  const wrapStyle: CSSProperties = {
    position: 'relative',
    width: '100%',
    maxWidth: '26rem',
    aspectRatio: '1 / 1',
    overflow: 'hidden',
    touchAction: 'none',
    userSelect: 'none',
  };

  const boardStyle: CSSProperties = {
    position: 'absolute',
    inset: 0,
    display: 'grid',
    gridTemplateColumns: `repeat(${cols}, 1fr)`,
    gridTemplateRows: `repeat(${rows}, 1fr)`,
    gap: '1px',
    background: 'var(--encore-border, #d8dee9)',
    zIndex: 1,
  };

  const canvasStyle: CSSProperties = {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    pointerEvents: 'none',
    zIndex: 2,
  };

  const cellStyle: CSSProperties = {
    position: 'relative',
    minWidth: 0,
    minHeight: 0,
    width: '100%',
    height: '100%',
    overflow: 'hidden',
  };

  return (
    <div ref={wrapRef} className={`encore-board-wrap ${className}`} style={wrapStyle}>
      <div
        ref={boardRef}
        className="encore-board"
        style={boardStyle}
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
              className="encore-board-cell"
              style={cellStyle}
            >
              {renderCell(row, col)}
            </div>
          )),
        )}
      </div>
      <canvas ref={canvasRef} style={canvasStyle} aria-hidden="true" />
    </div>
  );
}
