import type { WendMove, WendPlayState, WendPuzzle } from '@encore/game-wend';
import { fromCell, letterAt, toCell } from '@encore/game-wend';
import { GridBoard, usePointerInput, vibrate, type CellCoord, type CellRect } from '@encore/ui-kit';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ZipPathStyle } from '../lib/game-prefs.js';
import { playGameSfx, unlockGameSfx, type SfxOptions } from '../lib/game-sfx.js';

export interface WendBoardProps {
  puzzle: WendPuzzle;
  playState: WendPlayState;
  onMove: (move: WendMove) => boolean | void;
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
  pathStyle?: ZipPathStyle;
  sfx?: SfxOptions;
}

function coordFromCell(cell: number, cols: number): CellCoord {
  const { row, col } = fromCell(cell, cols);
  return { row, col };
}

function cellFromCoord(coord: CellCoord, cols: number): number {
  return toCell(coord.row, coord.col, cols);
}

function hasWall(puzzle: WendPuzzle, a: number, b: number): boolean {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  return puzzle.walls.some((w) => w.a === lo && w.b === hi);
}

export function WendBoard({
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
}: WendBoardProps) {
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
        // Host may have committed the word (active cleared)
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

  const { path, clearPath, pointerHandlers } = usePointerInput({
    getCellRects: () => rectsRef.current,
    seedPath,
    disabled: solved,
    snapTolerance: assistive ? 20 : 12,
    onDragEnterCell: (_cell, dragPath) => {
      unlockGameSfx();
      syncDragToState(dragPath);
    },
    onCellRelease: (cell, dragPath) => {
      unlockGameSfx();
      if (dragPath.length <= 1) {
        const tapped = cellFromCoord(cell, cols);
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
      } else {
        syncDragToState(dragPath);
      }
      clearPath();
    },
  });

  const overlayPath = path.length > 0 ? path : seedPath;
  const strokeWidth = assistive ? Math.max(pathWidth, 8) : pathWidth;
  const remaining = useMemo(() => {
    const done = new Map<string, number>();
    for (const { word } of playState.completed) done.set(word, (done.get(word) ?? 0) + 1);
    return puzzle.words.filter((w) => {
      const have = done.get(w) ?? 0;
      if (have <= 0) return true;
      done.set(w, have - 1);
      return false;
    });
  }, [puzzle.words, playState.completed]);

  return (
    <div
      className={`wend-board ${shake ? 'encore-shake' : ''}${assistive ? ' wend-board--assistive' : ''}`}
    >
      <ul className="wend-wordbank" aria-label="Word bank">
        {puzzle.words.map((word, i) => {
          const completedCount = playState.completed.filter((c) => c.word === word).length;
          const totalCount = puzzle.words.filter((w) => w === word).length;
          const idx = puzzle.words.slice(0, i).filter((w) => w === word).length;
          const isDone = idx < completedCount;
          return (
            <li
              key={`${word}-${i}`}
              className={`wend-wordbank__item${isDone ? ' wend-wordbank__item--done' : ''}`}
              data-remaining={remaining.includes(word) && !isDone ? '1' : '0'}
            >
              {word}
              {isDone ? <span className="sr-only"> completed</span> : null}
              {!isDone && totalCount > 1 ? (
                <span className="sr-only">
                  {' '}
                  ({idx + 1} of {totalCount})
                </span>
              ) : null}
            </li>
          );
        })}
      </ul>

      <GridBoard
        rows={rows}
        cols={cols}
        path={overlayPath}
        pathStrokeWidth={strokeWidth}
        pathStrokeStyle={pathStyle}
        onRectsChange={(rects) => {
          rectsRef.current = [...rects];
        }}
        pointerHandlers={pointerHandlers}
        aria-label="Wend puzzle board"
        className="wend-board__grid touch-none select-none"
        renderCell={(row, col) => {
          const cell = cellFromCoord({ row, col }, cols);
          const onPath = playState.activePath.includes(cell) || used.has(cell);
          const isHead =
            playState.activePath.length > 0 &&
            cell === playState.activePath[playState.activePath.length - 1];
          const wallClass: string[] = [];
          for (const [n, edge] of [
            [toCell(row - 1, col, cols), 'wend-cell--wall-t'],
            [toCell(row + 1, col, cols), 'wend-cell--wall-b'],
            [toCell(row, col - 1, cols), 'wend-cell--wall-l'],
            [toCell(row, col + 1, cols), 'wend-cell--wall-r'],
          ] as const) {
            if (n >= 0 && n < rows * cols && hasWall(puzzle, cell, n)) wallClass.push(edge);
          }

          return (
            <button
              type="button"
              tabIndex={isHead || playState.activePath.length === 0 ? 0 : -1}
              data-testid={`wend-cell-${row}-${col}`}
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
                'wend-cell encore-focus-ring',
                onPath ? 'wend-cell--visited' : '',
                isHead ? 'wend-cell--head' : '',
                used.has(cell) ? 'wend-cell--used' : '',
                ...wallClass,
              ]
                .filter(Boolean)
                .join(' ')}
            >
              <span className="wend-letter">{letterAt(puzzle, cell)}</span>
            </button>
          );
        }}
      />
      {!compact && (
        <p className="wend-board__status" aria-live="polite">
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
