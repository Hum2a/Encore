import type { StubMove, StubPlayState, StubPuzzle } from '@encore/engine-core';
import { GridBoard, usePointerInput, type CellCoord, type CellRect } from '@encore/ui-kit';
import { useCallback, useMemo, useRef } from 'react';
import { getStubAnswerCol } from './stub-helpers.js';

export interface StubBoardProps {
  puzzle: StubPuzzle;
  playState: StubPlayState;
  onMove: (move: StubMove) => void;
  onUndo: () => void;
  solved: boolean;
}

function valueAt(puzzle: StubPuzzle, col: number): number {
  return puzzle.min + col;
}

export function StubBoard({ puzzle, playState, onMove, onUndo, solved }: StubBoardProps) {
  const cols = puzzle.max - puzzle.min + 1;
  const rows = 1;
  const rectsRef = useRef<CellRect[]>([]);

  const isExcluded = useCallback(
    (col: number) => puzzle.excluded.includes(valueAt(puzzle, col)),
    [puzzle],
  );

  const answerCol = useMemo(() => getStubAnswerCol(puzzle), [puzzle]);

  const submitCell = useCallback(
    (cell: CellCoord) => {
      const guess = valueAt(puzzle, cell.col);
      onMove({ guess });
    },
    [onMove, puzzle],
  );

  const { path, clearPath, pointerHandlers } = usePointerInput({
    getCellRects: () => rectsRef.current,
    onCellRelease: (cell) => {
      submitCell(cell);
      clearPath();
    },
  });

  const handleKeyDown = (col: number, e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      submitCell({ row: 0, col });
    }
    if (e.key === 'Backspace' && playState.guesses.length > 0) {
      e.preventDefault();
      onUndo();
    }
    if (e.key === 'ArrowLeft' && col > 0) {
      e.preventDefault();
      const grid = (e.currentTarget as HTMLElement).closest('[role="grid"]');
      (
        grid?.querySelector(`[data-col="${col - 1}"] button:not([disabled])`) as HTMLElement
      )?.focus();
    }
    if (e.key === 'ArrowRight' && col < cols - 1) {
      e.preventDefault();
      const grid = (e.currentTarget as HTMLElement).closest('[role="grid"]');
      (
        grid?.querySelector(`[data-col="${col + 1}"] button:not([disabled])`) as HTMLElement
      )?.focus();
    }
  };

  return (
    <div className="flex flex-col items-center gap-4 w-full">
      <GridBoard
        rows={rows}
        cols={cols}
        path={path}
        onRectsChange={(rects) => {
          rectsRef.current = [...rects];
        }}
        pointerHandlers={pointerHandlers}
        aria-label="Stub puzzle board"
        renderCell={(_, col) => {
          const value = valueAt(puzzle, col);
          const excluded = isExcluded(col);
          const inPath = path.some((p) => p.col === col);
          const isAnswer = col === answerCol;
          return (
            <button
              type="button"
              tabIndex={col === 0 ? 0 : -1}
              data-testid={`cell-${value}`}
              data-answer={isAnswer ? 'true' : undefined}
              aria-label={excluded ? `Excluded ${value}` : `Cell ${value}`}
              disabled={excluded || solved}
              onKeyDown={(e) => handleKeyDown(col, e)}
              className={[
                'encore-focus-ring w-full h-full rounded-md border text-lg font-semibold flex items-center justify-center',
                excluded
                  ? 'encore-cell-wall opacity-50 cursor-not-allowed'
                  : 'bg-[var(--encore-cell-open)]',
                inPath ? 'encore-cell-trace text-white' : '',
                isAnswer && !excluded ? 'ring-2 ring-[var(--encore-focus)] ring-offset-1' : '',
              ].join(' ')}
            >
              {excluded ? '×' : value}
            </button>
          );
        }}
      />
      <p className="text-sm text-[var(--encore-muted)]" aria-live="polite">
        {solved
          ? 'Solved!'
          : 'Drag across cells or tap to select. Keyboard: focus a cell and press Enter.'}
      </p>
      <button type="button" className="sr-only" onClick={() => clearPath()}>
        Clear trace
      </button>
    </div>
  );
}
