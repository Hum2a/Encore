import { useEffect, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import type { CellCoord } from '../input/pointer-path.js';
import type { CellRect } from '../input/pointer-path.js';

/** Multi-color completed paths (e.g. Weave word traces). */
export interface ColoredBoardPath {
  readonly cells: readonly CellCoord[];
  readonly color: string;
  /** Draw directional chevrons along the stroke. */
  readonly arrows?: boolean;
}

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
  style?: CSSProperties;
  'aria-label'?: string;
  /** Optional thicker path stroke (default 4). */
  pathStrokeWidth?: number;
  /** Path stroke style; also reads --encore-cell-trace-dash / --encore-cell-trace-glow. */
  pathStrokeStyle?: 'solid' | 'dashed' | 'glow';
  /** Drawn under the main path (e.g. developer solution peek). */
  ghostPath?: readonly CellCoord[];
  /** Colored completed paths drawn under the active path. */
  coloredPaths?: readonly ColoredBoardPath[];
  /**
   * Draw paths between cell surfaces and cell content so strokes highlight
   * behind letters/numbers instead of covering them (Weave-style).
   */
  pathUnderContent?: boolean;
  /** Background for the surface layer when `pathUnderContent` is set. */
  cellSurface?: (row: number, col: number) => string | undefined;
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

function drawChevron(
  ctx: CanvasRenderingContext2D,
  from: { x: number; y: number },
  to: { x: number; y: number },
  fill: string,
  size: number,
) {
  const mx = (from.x + to.x) / 2;
  const my = (from.y + to.y) / 2;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const px = -uy;
  const py = ux;
  const tip = size * 0.55;
  const wing = size * 0.45;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(mx + ux * tip, my + uy * tip);
  ctx.lineTo(mx - ux * tip * 0.35 + px * wing, my - uy * tip * 0.35 + py * wing);
  ctx.lineTo(mx - ux * tip * 0.35 - px * wing, my - uy * tip * 0.35 - py * wing);
  ctx.closePath();
  ctx.fill();
}

function strokePath(
  ctx: CanvasRenderingContext2D,
  centers: { x: number; y: number }[],
  color: string,
  lineWidth: number,
  arrows: boolean,
  /** Wide cell-filling highlight (LinkedIn Weave); solid stroke, small carets. */
  wideHighlight = false,
) {
  if (centers.length < 2) return;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.setLineDash([]);
  ctx.shadowBlur = 0;
  ctx.strokeStyle = color;
  if (wideHighlight) {
    ctx.globalAlpha = 1;
    ctx.lineWidth = lineWidth;
    ctx.beginPath();
    ctx.moveTo(centers[0]!.x, centers[0]!.y);
    for (let i = 1; i < centers.length; i++) {
      ctx.lineTo(centers[i]!.x, centers[i]!.y);
    }
    ctx.stroke();
  } else {
    // Soft tube for thinner overlaid traces (Stitch / legacy)
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = lineWidth + 5;
    ctx.beginPath();
    ctx.moveTo(centers[0]!.x, centers[0]!.y);
    for (let i = 1; i < centers.length; i++) {
      ctx.lineTo(centers[i]!.x, centers[i]!.y);
    }
    ctx.stroke();
    ctx.globalAlpha = 0.88;
    ctx.lineWidth = lineWidth;
    ctx.beginPath();
    ctx.moveTo(centers[0]!.x, centers[0]!.y);
    for (let i = 1; i < centers.length; i++) {
      ctx.lineTo(centers[i]!.x, centers[i]!.y);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  if (arrows) {
    const chevron = wideHighlight
      ? Math.min(12, Math.max(6, lineWidth * 0.16))
      : Math.max(5, lineWidth * 0.9);
    for (let i = 1; i < centers.length; i++) {
      drawChevron(ctx, centers[i - 1]!, centers[i]!, '#ffffff', chevron);
    }
  }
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
  style,
  'aria-label': ariaLabel = 'Puzzle board',
  pathStrokeWidth = 4,
  pathStrokeStyle = 'solid',
  ghostPath,
  coloredPaths,
  pathUnderContent = false,
  cellSurface,
}: GridBoardProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pathRef = useRef(path);
  const ghostRef = useRef(ghostPath);
  const coloredRef = useRef(coloredPaths);
  const underRef = useRef(pathUnderContent);
  const rectsRef = useRef<CellRect[]>([]);
  const rafRef = useRef<number | null>(null);
  const sizeRef = useRef(0);

  pathRef.current = path;
  ghostRef.current = ghostPath;
  coloredRef.current = coloredPaths;
  underRef.current = pathUnderContent;

  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    const board = boardRef.current;
    if (!wrap || !board) return;

    const measure = () => {
      const parent = wrap.parentElement;
      const parentStyle = parent ? getComputedStyle(parent) : null;
      const parentWidth = parent
        ? parent.clientWidth -
          (parseFloat(parentStyle?.paddingLeft ?? '0') || 0) -
          (parseFloat(parentStyle?.paddingRight ?? '0') || 0)
        : wrap.clientWidth || 320;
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

      const cellSize = rectsRef.current[0]?.size ?? 0;
      const under = underRef.current;
      // ~80% of cell - LinkedIn Weave-style sausage highlights
      const highlightWidth =
        under && cellSize > 0 ? Math.max(pathStrokeWidth, cellSize * 0.82) : pathStrokeWidth;

      const colored = coloredRef.current;
      if (colored) {
        for (const trace of colored) {
          if (trace.cells.length < 2) continue;
          const centers = pathCenters(trace.cells, rectsRef.current);
          strokePath(
            ctx,
            centers,
            trace.color,
            under ? highlightWidth : Math.max(pathStrokeWidth, 7),
            Boolean(trace.arrows),
            under,
          );
        }
      }

      const ghost = ghostRef.current;
      if (ghost && ghost.length >= 2) {
        const ghostCenters = pathCenters(ghost, rectsRef.current);
        if (ghostCenters.length >= 2) {
          const muted =
            getComputedStyle(wrap).getPropertyValue('--encore-muted').trim() || '#5c6578';
          ctx.strokeStyle = muted;
          ctx.globalAlpha = 0.55;
          ctx.lineWidth = Math.max(2, (under ? highlightWidth : pathStrokeWidth) - 2);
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

      if (under) {
        // Same under-letter layer + width as completed words
        strokePath(ctx, centers, traceColor, highlightWidth, false, true);
        return;
      }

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
        pathStrokeStyle === 'glow' || Number(glowRaw) > 0 ? Math.max(Number(glowRaw) || 10, 6) : 0;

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
  }, [path, ghostPath, coloredPaths, rows, cols, pathStrokeWidth, pathStrokeStyle]);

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
    zIndex: pathUnderContent ? 1 : 2,
  };

  const cellStyle: CSSProperties = {
    position: 'relative',
    minWidth: 0,
    minHeight: 0,
    width: '100%',
    height: '100%',
    overflow: 'hidden',
  };

  const contentBoardStyle: CSSProperties = pathUnderContent
    ? { ...boardStyle, zIndex: 2, background: 'transparent' }
    : boardStyle;

  const cells = Array.from({ length: rows }, (_, row) => (
    <div key={row} role="row" aria-rowindex={row + 1} style={{ display: 'contents' }}>
      {Array.from({ length: cols }, (_, col) => (
        <div
          key={`${row}-${col}`}
          data-cell
          data-row={row}
          data-col={col}
          role="gridcell"
          aria-colindex={col + 1}
          className="encore-board-cell"
          style={cellStyle}
        >
          {renderCell(row, col)}
        </div>
      ))}
    </div>
  ));

  return (
    <div
      ref={wrapRef}
      className={`encore-board-wrap ${className}`}
      style={{ ...wrapStyle, ...style }}
    >
      {pathUnderContent ? (
        <div
          className="encore-board encore-board--surfaces"
          style={{ ...boardStyle, zIndex: 0 }}
          aria-hidden="true"
        >
          {Array.from({ length: rows }, (_, row) =>
            Array.from({ length: cols }, (_, col) => (
              <div
                key={`surface-${row}-${col}`}
                className="encore-board-cell encore-board-cell--surface"
                style={{
                  ...cellStyle,
                  background: cellSurface?.(row, col) ?? 'var(--encore-surface, #fff)',
                }}
              />
            )),
          )}
        </div>
      ) : null}
      {!pathUnderContent ? null : <canvas ref={canvasRef} style={canvasStyle} aria-hidden="true" />}
      <div
        ref={boardRef}
        className="encore-board"
        style={contentBoardStyle}
        role="grid"
        aria-rowcount={rows}
        aria-colcount={cols}
        aria-label={ariaLabel}
        {...pointerHandlers}
      >
        {cells}
      </div>
      {pathUnderContent ? null : <canvas ref={canvasRef} style={canvasStyle} aria-hidden="true" />}
    </div>
  );
}
