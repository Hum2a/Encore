import type { WeaveMove, WeavePlayState, WeavePuzzle, WeaveWordPath } from '@encore/game-weave';
import { fromCell, letterAt, toCell } from '@encore/game-weave';
import {
  GridBoard,
  usePointerInput,
  vibrate,
  type CellCoord,
  type CellRect,
  type ColoredBoardPath,
} from '@encore/ui-kit';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { StitchPathStyle } from '../lib/game-prefs.js';
import { playGameSfx, unlockGameSfx, type SfxOptions } from '../lib/game-sfx.js';

/** LinkedIn-Weave-style path palette (Encore-owned hues, same role). */
export const WEND_PATH_COLORS = [
  '#c0267a', // magenta
  '#ea580c', // orange
  '#9f1239', // maroon
  '#0284c7', // sky
  '#65a30d', // lime
  '#ca8a04', // gold
  '#7c3aed', // violet
  '#0d9488', // teal
] as const;

export interface WeaveBoardProps {
  puzzle: WeavePuzzle;
  playState: WeavePlayState;
  onMove: (move: WeaveMove) => boolean | void;
  onUndo: () => void;
  solved: boolean;
  compact?: boolean;
  solution?: unknown;
  revealSolution?: boolean;
  shakeToken?: number;
  assistive?: boolean;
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

function hasWall(puzzle: WeavePuzzle, a: number, b: number): boolean {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  return puzzle.walls.some((w) => w.a === lo && w.b === hi);
}

function pathColor(index: number): string {
  return WEND_PATH_COLORS[index % WEND_PATH_COLORS.length]!;
}

function lightFill(hex: string): string {
  return `color-mix(in srgb, ${hex} 28%, white)`;
}

/** Stable bank slots: puzzle words sorted by length (then alpha), LinkedIn-style. */
function bankSlots(words: readonly string[]): { word: string; puzzleIndex: number }[] {
  return words
    .map((word, puzzleIndex) => ({ word, puzzleIndex }))
    .sort(
      (a, b) =>
        a.word.length - b.word.length ||
        a.word.localeCompare(b.word) ||
        a.puzzleIndex - b.puzzleIndex,
    );
}

function matchCompleted(
  slots: { word: string; puzzleIndex: number }[],
  completed: readonly WeaveWordPath[],
): Map<number, { entry: WeaveWordPath; colorIndex: number }> {
  const remaining = completed.map((entry, colorIndex) => ({ entry, colorIndex }));
  const out = new Map<number, { entry: WeaveWordPath; colorIndex: number }>();
  for (const slot of slots) {
    const idx = remaining.findIndex((r) => r.entry.word === slot.word);
    if (idx >= 0) {
      out.set(slot.puzzleIndex, remaining[idx]!);
      remaining.splice(idx, 1);
    }
  }
  return out;
}

export function WeaveBoard({
  puzzle,
  playState,
  onMove,
  onUndo,
  solved,
  compact = false,
  shakeToken = 0,
  assistive = false,
  haptics = true,
  illegalShake = true,
  pathWidth = 6,
  pathStyle = 'solid',
  sfx,
}: WeaveBoardProps) {
  const { rows, cols } = puzzle;
  const rectsRef = useRef<CellRect[]>([]);
  const [shake, setShake] = useState(false);
  const playStateRef = useRef(playState);
  playStateRef.current = playState;
  const localPathRef = useRef(playState.activePath);
  localPathRef.current = playState.activePath;
  const sfxRef = useRef(sfx);
  sfxRef.current = sfx;
  const completedBeforeRef = useRef(playState.completed.length);

  useEffect(() => {
    if (playState.completed.length > completedBeforeRef.current) {
      playGameSfx('word', sfxRef.current ?? { enabled: false, volume: 0, tone: 'soft' });
    }
    completedBeforeRef.current = playState.completed.length;
  }, [playState.completed.length]);

  useEffect(() => {
    if (shakeToken > 0 && illegalShake) {
      setShake(true);
      window.setTimeout(() => setShake(false), 300);
    }
  }, [shakeToken, illegalShake]);

  const slots = useMemo(() => bankSlots(puzzle.words), [puzzle.words]);
  const completedBySlot = useMemo(
    () => matchCompleted(slots, playState.completed),
    [slots, playState.completed],
  );

  const cellMeta = useMemo(() => {
    const map = new Map<number, { color: string; isStart: boolean; colorIndex: number }>();
    playState.completed.forEach((entry, colorIndex) => {
      const color = pathColor(colorIndex);
      entry.path.forEach((cell, i) => {
        map.set(cell, { color, isStart: i === 0, colorIndex });
      });
    });
    return map;
  }, [playState.completed]);

  const coloredPaths: ColoredBoardPath[] = useMemo(
    () =>
      playState.completed.map((entry, i) => ({
        cells: entry.path.map((c) => coordFromCell(c, cols)),
        color: pathColor(i),
        arrows: true,
      })),
    [playState.completed, cols],
  );

  const used = useMemo(() => {
    const s = new Set<number>();
    for (const { path } of playState.completed) {
      for (const c of path) s.add(c);
    }
    return s;
  }, [playState.completed]);

  const seedPath = useMemo(
    () => playState.activePath.map((c) => coordFromCell(c, cols)),
    [playState.activePath, cols],
  );

  const tryRestartAt = useCallback(
    (coord: CellCoord): boolean => {
      const to = cellFromCoord(coord, cols);
      const active = localPathRef.current;
      if (active.length === 0) return false;
      if (active.includes(to)) return false;
      const head = active[active.length - 1]!;
      const headCoord = coordFromCell(head, cols);
      const isAdj = Math.abs(headCoord.row - coord.row) + Math.abs(headCoord.col - coord.col) === 1;
      if (isAdj) return false;
      const accepted = onMove({ type: 'extend', to });
      if (accepted === false) return false;
      localPathRef.current = playStateRef.current.activePath;
      if (playStateRef.current.activePath.length > 0) {
        playGameSfx('move', sfxRef.current ?? { enabled: false, volume: 0, tone: 'soft' });
      }
      return true;
    },
    [cols, onMove],
  );

  const syncDragToState = useCallback(
    (dragPath: readonly CellCoord[]) => {
      if (dragPath.length === 0) return;
      const targetLen = dragPath.length;
      const currentLen = localPathRef.current.length;

      if (targetLen === currentLen + 1 || (currentLen === 0 && targetLen === 1)) {
        const coord = dragPath[targetLen - 1]!;
        const to = cellFromCoord(coord, cols);
        const accepted = onMove({ type: 'extend', to });
        if (accepted === false) return;
        localPathRef.current = playStateRef.current.activePath;
        if (playStateRef.current.activePath.length > 0) {
          playGameSfx('move', sfxRef.current ?? { enabled: false, volume: 0, tone: 'soft' });
        }
        return;
      }
      if (targetLen === currentLen - 1 && currentLen > 0) {
        const accepted = onMove({ type: 'backtrack' });
        if (accepted !== false) {
          localPathRef.current = localPathRef.current.slice(0, -1);
          playGameSfx('undo', sfxRef.current ?? { enabled: false, volume: 0, tone: 'soft' });
        }
      }
    },
    [cols, onMove],
  );

  const { path, clearPath, setPath, pointerHandlers } = usePointerInput({
    getCellRects: () => rectsRef.current,
    seedPath,
    disabled: solved,
    snapTolerance: assistive ? 20 : 12,
    onDragEnterCell: (cell, dragPath) => {
      unlockGameSfx();
      // Pointer layer keeps the seeded path on non-adjacent press - restart here.
      if (tryRestartAt(cell)) {
        setPath([cell]);
        return;
      }
      syncDragToState(dragPath);
    },
    onCellRelease: (cell, dragPath) => {
      unlockGameSfx();
      const tapped = cellFromCoord(cell, cols);
      const active = localPathRef.current;
      // Already placed as the sole active cell (e.g. restart on press)
      if (active.length === 1 && active[0] === tapped) {
        clearPath();
        return;
      }
      if (dragPath.length <= 1) {
        const accepted = onMove({ type: 'extend', to: tapped });
        if (accepted === false) {
          if (illegalShake) {
            setShake(true);
            vibrate([20, 40, 20], haptics);
            window.setTimeout(() => setShake(false), 300);
          }
          playGameSfx('illegal', sfxRef.current ?? { enabled: false, volume: 0, tone: 'soft' });
        } else {
          localPathRef.current = playStateRef.current.activePath;
        }
      } else if (!tryRestartAt(cell)) {
        syncDragToState(dragPath);
      } else {
        setPath([cell]);
      }
      clearPath();
    },
  });

  const overlayPath = path.length > 0 ? path : seedPath;
  const strokeWidth = assistive ? Math.max(pathWidth, 8) : pathWidth;

  return (
    <div
      className={`weave-board ${shake ? 'encore-shake' : ''}${assistive ? ' weave-board--assistive' : ''}`}
    >
      <GridBoard
        rows={rows}
        cols={cols}
        path={overlayPath}
        pathStrokeWidth={strokeWidth}
        pathStrokeStyle={pathStyle}
        coloredPaths={coloredPaths}
        pathUnderContent
        cellSurface={(row, col) => {
          const cell = cellFromCoord({ row, col }, cols);
          const meta = cellMeta.get(cell);
          if (meta) return lightFill(meta.color);
          const onActive = playState.activePath.includes(cell);
          const isHead =
            playState.activePath.length > 0 &&
            cell === playState.activePath[playState.activePath.length - 1];
          if (isHead) {
            return `color-mix(in srgb, var(--weave-visited, #e8eef8) 70%, var(--weave-path, #0f1219))`;
          }
          if (onActive) return 'var(--weave-visited, #e8eef8)';
          return 'var(--weave-board-bg, #fafaf9)';
        }}
        onRectsChange={(rects) => {
          rectsRef.current = [...rects];
        }}
        pointerHandlers={pointerHandlers}
        aria-label="Weave puzzle board"
        className="weave-board__grid touch-none select-none"
        renderCell={(row, col) => {
          const cell = cellFromCoord({ row, col }, cols);
          const meta = cellMeta.get(cell);
          const onActive = playState.activePath.includes(cell);
          const isHead =
            playState.activePath.length > 0 &&
            cell === playState.activePath[playState.activePath.length - 1];
          const wallClass: string[] = [];
          for (const [n, edge] of [
            [toCell(row - 1, col, cols), 'weave-cell--wall-t'],
            [toCell(row + 1, col, cols), 'weave-cell--wall-b'],
            [toCell(row, col - 1, cols), 'weave-cell--wall-l'],
            [toCell(row, col + 1, cols), 'weave-cell--wall-r'],
          ] as const) {
            if (n >= 0 && n < rows * cols && hasWall(puzzle, cell, n)) wallClass.push(edge);
          }

          return (
            <button
              type="button"
              tabIndex={isHead || playState.activePath.length === 0 ? 0 : -1}
              data-testid={`weave-cell-${row}-${col}`}
              data-row={row}
              data-col={col}
              data-cell=""
              aria-label={`Letter ${letterAt(puzzle, cell)}, row ${row + 1}, column ${col + 1}`}
              disabled={solved}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  unlockGameSfx();
                  onMove({ type: 'extend', to: cell });
                }
                if (e.key === 'z' || e.key === 'Z' || e.key === 'Backspace') {
                  e.preventDefault();
                  onUndo();
                }
              }}
              className={[
                'weave-cell encore-focus-ring',
                onActive ? 'weave-cell--visited' : '',
                isHead ? 'weave-cell--head' : '',
                meta ? 'weave-cell--filled' : '',
                used.has(cell) && !meta ? 'weave-cell--used' : '',
                ...wallClass,
              ]
                .filter(Boolean)
                .join(' ')}
            >
              <span className="weave-letter">{letterAt(puzzle, cell)}</span>
              {meta?.isStart ? (
                <span className="weave-cell__start" aria-hidden="true" title="Word start">
                  ✓
                </span>
              ) : null}
            </button>
          );
        }}
      />

      <ul className="weave-wordbank" aria-label="Word bank">
        {slots.map((slot) => {
          const found = completedBySlot.get(slot.puzzleIndex);
          if (found) {
            const color = pathColor(found.colorIndex);
            return (
              <li
                key={`found-${slot.puzzleIndex}`}
                className="weave-wordbank__row weave-wordbank__row--found"
                style={{ ['--weave-word-color' as string]: color }}
              >
                <span className="weave-wordbank__tiles" aria-label={found.entry.word}>
                  {[...found.entry.word].map((ch, i) => (
                    <span key={`${ch}-${i}`} className="weave-wordbank__tile">
                      {ch}
                    </span>
                  ))}
                </span>
                <span className="weave-wordbank__check" aria-hidden="true">
                  ✓
                </span>
                <span className="sr-only"> completed</span>
              </li>
            );
          }
          return (
            <li
              key={`hidden-${slot.puzzleIndex}`}
              className="weave-wordbank__row weave-wordbank__row--hidden"
              aria-label={`${slot.word.length}-letter word, not yet found`}
            >
              <span className="weave-wordbank__placeholders" aria-hidden="true">
                {Array.from({ length: slot.word.length }, (_, i) => (
                  <span key={i} className="weave-wordbank__ph" />
                ))}
              </span>
            </li>
          );
        })}
      </ul>

      {!compact && (
        <p className="weave-board__status" aria-live="polite">
          {solved
            ? 'Solved!'
            : `${playState.completed.length} / ${puzzle.words.length} words · ${used.size + playState.activePath.length} cells`}
        </p>
      )}
      <span className="sr-only" aria-live="polite">
        {solved
          ? 'Solved!'
          : `Completed ${playState.completed.length} of ${puzzle.words.length} words.`}
      </span>
    </div>
  );
}
