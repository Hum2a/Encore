import {
  conflictCells,
  type PolarMove,
  type PolarPlayState,
  type PolarPuzzle,
} from '@encore/game-polar';
import { GridBoard, usePointerInput, type CellRect } from '@encore/ui-kit';
import { useCallback, useMemo, useRef, useState } from 'react';

export interface PolarBoardProps {
  puzzle: PolarPuzzle;
  playState: PolarPlayState;
  onMove: (move: PolarMove) => boolean | void;
  onUndo: () => void;
  solved: boolean;
  compact?: boolean;
  solution?: unknown;
  revealSolution?: boolean;
  assistive?: boolean;
}

export function PolarBoard({
  puzzle,
  playState,
  onMove,
  solved,
  compact,
  revealSolution,
  solution,
  assistive,
}: PolarBoardProps) {
  const rectsRef = useRef<readonly CellRect[]>([]);
  const [, setRectsVersion] = useState(0);
  const conflicts = useMemo(
    () => conflictCells(playState.board, puzzle.size),
    [playState.board, puzzle.size],
  );
  const solutionGrid =
    revealSolution && solution && typeof solution === 'object' && 'grid' in solution
      ? (solution as { grid: number[] }).grid
      : null;
  const filled = playState.board.filter((v) => v > 0).length;

  const onRectsChange = useCallback((rects: readonly CellRect[]) => {
    rectsRef.current = rects;
    setRectsVersion((v) => v + 1);
  }, []);

  const { pointerHandlers } = usePointerInput({
    getCellRects: () => rectsRef.current,
    disabled: solved,
    onCellPress: (coord) => {
      onMove({ type: 'select', cell: coord.row * puzzle.size + coord.col });
    },
  });

  const paint = (value: 1 | 2) => {
    if (solved) return;
    onMove({ type: 'paint', value });
  };

  return (
    <div
      className={`polar-board${compact ? ' polar-board--compact' : ''}${assistive ? ' polar-board--assistive' : ''}`}
    >
      <GridBoard
        rows={puzzle.size}
        cols={puzzle.size}
        path={[]}
        renderCell={(row, col) => {
          const cell = row * puzzle.size + col;
          const given = (puzzle.givens[cell] ?? 0) > 0;
          const value = playState.board[cell] ?? 0;
          const peek = solutionGrid?.[cell];
          return (
            <div
              className={[
                'polar-cell',
                given ? 'polar-cell--given' : '',
                playState.selected === cell ? 'polar-cell--selected' : '',
                conflicts.has(cell) ? 'polar-cell--conflict' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              data-cell={cell}
              data-value={value}
            >
              {value === 1 ? <span className="polar-tile polar-tile--ink" /> : null}
              {value === 2 ? <span className="polar-tile polar-tile--open" /> : null}
              {value === 0 && peek === 1 ? (
                <span className="polar-tile polar-tile--peek-ink" />
              ) : null}
              {value === 0 && peek === 2 ? (
                <span className="polar-tile polar-tile--peek-open" />
              ) : null}
            </div>
          );
        }}
        onRectsChange={onRectsChange}
        pointerHandlers={pointerHandlers}
        className="polar-board__grid"
        aria-label="Polar puzzle board"
      />
      <div className="polar-pad" role="group" aria-label="Polar tiles">
        <button
          type="button"
          className="polar-pad__btn encore-focus-ring"
          onClick={() => paint(1)}
          disabled={solved}
        >
          Ink
        </button>
        <button
          type="button"
          className="polar-pad__btn encore-focus-ring"
          onClick={() => paint(2)}
          disabled={solved}
        >
          Open
        </button>
        <button
          type="button"
          className="polar-pad__btn polar-pad__btn--util encore-focus-ring"
          onClick={() => onMove({ type: 'erase' })}
          disabled={solved}
        >
          Clear
        </button>
      </div>
      <span className="sr-only" aria-live="polite">
        {solved ? 'Solved' : `Filled ${filled} of ${puzzle.size * puzzle.size}`}
      </span>
    </div>
  );
}
