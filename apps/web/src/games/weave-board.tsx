import type { WeaveMove, WeavePlayState, WeavePuzzle, WeaveWordPath } from '@encore/game-weave';
import { fromCell, legalExtends, letterAt, remainingWords, toCell } from '@encore/game-weave';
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

function hexToRgba(hex: string, alpha: number): string {
  if (!hex.startsWith('#')) return hex;
  const clean = hex.replace('#', '');
  if (clean.length === 3) {
    const r = parseInt(clean[0]! + clean[0]!, 16);
    const g = parseInt(clean[1]! + clean[1]!, 16);
    const b = parseInt(clean[2]! + clean[2]!, 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  const r = parseInt(clean.substring(0, 2), 16);
  const g = parseInt(clean.substring(2, 4), 16);
  const b = parseInt(clean.substring(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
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
  const [highlightedColorIndex, setHighlightedColorIndex] = useState<number | null>(null);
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
      playState.completed.map((entry, i) => {
        const baseColor = pathColor(i);
        const isDimmed = highlightedColorIndex !== null && highlightedColorIndex !== i;
        const color = isDimmed ? `color-mix(in srgb, ${baseColor} 25%, #94a3b8)` : baseColor;
        return {
          cells: entry.path.map((c) => coordFromCell(c, cols)),
          color,
          arrows: true,
        };
      }),
    [playState.completed, cols, highlightedColorIndex],
  );

  const used = useMemo(() => {
    const s = new Set<number>();
    for (const { path } of playState.completed) {
      for (const c of path) s.add(c);
    }
    return s;
  }, [playState.completed]);

  const remaining = useMemo(() => remainingWords(playState), [playState]);

  const currentSpelled = useMemo(
    () => playState.activePath.map((c) => letterAt(puzzle, c)).join(''),
    [puzzle, playState.activePath],
  );

  const isMatch = useMemo(
    () => currentSpelled.length > 0 && remaining.includes(currentSpelled),
    [currentSpelled, remaining],
  );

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

  // Global keyboard shortcuts for desktop typing and quick ergonomics
  useEffect(() => {
    if (solved) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'Backspace') {
        const active = localPathRef.current;
        if (active.length > 0) {
          e.preventDefault();
          unlockGameSfx();
          const accepted = onMove({ type: 'backtrack' });
          if (accepted !== false) {
            localPathRef.current = localPathRef.current.slice(0, -1);
            clearPath();
            playGameSfx('undo', sfxRef.current ?? { enabled: false, volume: 0, tone: 'soft' });
          }
        }
        return;
      }

      if (e.key === 'Escape') {
        if (localPathRef.current.length > 0) {
          e.preventDefault();
          unlockGameSfx();
          onMove({ type: 'reset' });
          localPathRef.current = [];
          clearPath();
          playGameSfx('undo', sfxRef.current ?? { enabled: false, volume: 0, tone: 'soft' });
        } else if (highlightedColorIndex !== null) {
          e.preventDefault();
          setHighlightedColorIndex(null);
        }
        return;
      }

      if (/^[a-zA-Z]$/.test(e.key)) {
        const keyUpper = e.key.toUpperCase();
        const state = playStateRef.current;
        const legal = legalExtends(state);
        const matches = legal.filter((cell) => letterAt(puzzle, cell).toUpperCase() === keyUpper);

        if (matches.length > 0) {
          e.preventDefault();
          unlockGameSfx();
          const targetCell = matches[0]!;
          const accepted = onMove({ type: 'extend', to: targetCell });
          if (accepted !== false) {
            localPathRef.current = playStateRef.current.activePath;
            clearPath();
            if (playStateRef.current.activePath.length > 0) {
              playGameSfx('move', sfxRef.current ?? { enabled: false, volume: 0, tone: 'soft' });
            }
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [solved, puzzle, onMove, clearPath, highlightedColorIndex]);

  const overlayPath = path.length > 0 ? path : seedPath;
  const strokeWidth = assistive ? Math.max(pathWidth, 8) : pathWidth;
  const activeColor = pathColor(playState.completed.length);
  const activeTraceColor = hexToRgba(activeColor, 0.42);

  return (
    <div
      className={`weave-board ${shake ? 'encore-shake' : ''}${assistive ? ' weave-board--assistive' : ''}`}
      style={{
        ['--weave-active-color' as string]: activeColor,
        ['--encore-cell-trace' as string]: activeTraceColor,
      }}
    >
      <div className="weave-tray" role="region" aria-label="Current word tray">
        {currentSpelled.length > 0 ? (
          <div className={`weave-tray__active ${isMatch ? 'weave-tray__active--match' : ''}`}>
            <div className="weave-tray__tiles" aria-label={`Spelling ${currentSpelled}`}>
              {[...currentSpelled].map((letter, i) => (
                <span
                  key={`${letter}-${i}`}
                  className={`weave-tray__tile ${i === currentSpelled.length - 1 ? 'weave-tray__tile--head' : ''}`}
                >
                  {letter}
                </span>
              ))}
            </div>
            <div className="weave-tray__meta">
              <span className="weave-tray__count">
                {currentSpelled.length} {currentSpelled.length === 1 ? 'letter' : 'letters'}
                {isMatch ? ' · Match!' : ''}
              </span>
              <button
                type="button"
                className="weave-tray__clear encore-focus-ring"
                onClick={() => {
                  unlockGameSfx();
                  onMove({ type: 'reset' });
                  localPathRef.current = [];
                  clearPath();
                  playGameSfx(
                    'undo',
                    sfxRef.current ?? { enabled: false, volume: 0, tone: 'soft' },
                  );
                }}
                aria-label="Clear active word path"
                title="Clear active word"
              >
                ✕
              </button>
            </div>
          </div>
        ) : (
          <div className="weave-tray__idle">
            <span className="weave-tray__prompt">
              {solved
                ? 'All words woven!'
                : `${remaining.length} ${remaining.length === 1 ? 'word' : 'words'} left`}
            </span>
            {!solved && (
              <span className="weave-tray__hint">
                Trace or type adjacent letters to weave words
              </span>
            )}
          </div>
        )}
      </div>

      <GridBoard
        rows={rows}
        cols={cols}
        path={overlayPath}
        pathStrokeWidth={strokeWidth}
        pathStrokeStyle={pathStyle}
        coloredPaths={coloredPaths}
        pathUnderContent
        style={{
          ['--encore-cell-trace' as string]: activeTraceColor,
        }}
        cellSurface={(row, col) => {
          const cell = cellFromCoord({ row, col }, cols);
          const meta = cellMeta.get(cell);
          if (meta) {
            if (highlightedColorIndex !== null && highlightedColorIndex !== meta.colorIndex) {
              return `color-mix(in srgb, ${lightFill(meta.color)} 30%, #f4f4f5)`;
            }
            return lightFill(meta.color);
          }
          const onActive = playState.activePath.includes(cell);
          const isHead =
            playState.activePath.length > 0 &&
            cell === playState.activePath[playState.activePath.length - 1];
          if (isHead) {
            return hexToRgba(activeColor, 0.32);
          }
          if (onActive) {
            return hexToRgba(activeColor, 0.22);
          }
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
          const isHighlighted = meta !== undefined && highlightedColorIndex === meta.colorIndex;
          const isDimmed =
            meta !== undefined &&
            highlightedColorIndex !== null &&
            highlightedColorIndex !== meta.colorIndex;

          const shadows: string[] = [];
          const wallClass: string[] = [];
          if (row > 0 && hasWall(puzzle, cell, toCell(row - 1, col, cols))) {
            wallClass.push('weave-cell--wall-t');
            shadows.push('inset 0 3.5px 0 0 var(--weave-wall, var(--encore-ink))');
          }
          if (row < rows - 1 && hasWall(puzzle, cell, toCell(row + 1, col, cols))) {
            wallClass.push('weave-cell--wall-b');
            shadows.push('inset 0 -3.5px 0 0 var(--weave-wall, var(--encore-ink))');
          }
          if (col > 0 && hasWall(puzzle, cell, toCell(row, col - 1, cols))) {
            wallClass.push('weave-cell--wall-l');
            shadows.push('inset 3.5px 0 0 0 var(--weave-wall, var(--encore-ink))');
          }
          if (col < cols - 1 && hasWall(puzzle, cell, toCell(row, col + 1, cols))) {
            wallClass.push('weave-cell--wall-r');
            shadows.push('inset -3.5px 0 0 0 var(--weave-wall, var(--encore-ink))');
          }
          if (isHead) {
            shadows.push(`inset 0 0 0 2.5px ${activeColor}`);
          }
          if (isHighlighted) {
            shadows.push('inset 0 0 0 2.5px var(--weave-path, var(--encore-ink))');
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
              style={shadows.length > 0 ? { boxShadow: shadows.join(', ') } : undefined}
              onClick={() => {
                if (highlightedColorIndex !== null) {
                  setHighlightedColorIndex(null);
                }
              }}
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
                isHighlighted ? 'weave-cell--highlighted' : '',
                isDimmed ? 'weave-cell--dimmed' : '',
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
            const isHighlighted = highlightedColorIndex === found.colorIndex;
            return (
              <li
                key={`found-${slot.puzzleIndex}`}
                className={`weave-wordbank__row weave-wordbank__row--found ${isHighlighted ? 'weave-wordbank__row--highlighted' : ''}`}
                style={{ ['--weave-word-color' as string]: color }}
              >
                <button
                  type="button"
                  className="weave-wordbank__btn encore-focus-ring"
                  onClick={() => {
                    setHighlightedColorIndex(isHighlighted ? null : found.colorIndex);
                  }}
                  aria-label={`${found.entry.word}, click to ${isHighlighted ? 'unhighlight' : 'highlight'} path on board`}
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
                </button>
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
              <span className="weave-wordbank__len" aria-hidden="true">
                {slot.word.length} letters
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
