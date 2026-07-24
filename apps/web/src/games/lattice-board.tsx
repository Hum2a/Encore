import {
  allConflicts,
  BOX_H,
  BOX_W,
  hasNote,
  SIZE,
  toCell,
  type LatticeMove,
  type LatticePlayState,
  type LatticePuzzle,
} from '@encore/game-lattice';
import { GridBoard, usePointerInput, type CellRect } from '@encore/ui-kit';
import { useCallback, useMemo, useRef, useState } from 'react';

export interface LatticeBoardProps {
  puzzle: LatticePuzzle;
  playState: LatticePlayState;
  onMove: (move: LatticeMove) => boolean | void;
  onUndo: () => void;
  solved: boolean;
  compact?: boolean;
  solution?: unknown;
  revealSolution?: boolean;
  shakeToken?: number;
  assistive?: boolean;
  haptics?: boolean;
  illegalShake?: boolean;
  sfx?: { enabled: boolean; volume: number; tone: 'soft' | 'bright' | 'arcade' };
}

export function LatticeBoard({
  puzzle,
  playState,
  onMove,
  onUndo,
  solved,
  compact,
  revealSolution,
  solution,
  assistive,
}: LatticeBoardProps) {
  const rectsRef = useRef<readonly CellRect[]>([]);
  const [, setRectsVersion] = useState(0);
  const conflicts = useMemo(() => allConflicts(playState.board), [playState.board]);

  const solutionGrid =
    revealSolution && solution && typeof solution === 'object' && 'grid' in solution
      ? (solution as { grid: number[] }).grid
      : null;

  const onRectsChange = useCallback((rects: readonly CellRect[]) => {
    rectsRef.current = rects;
    setRectsVersion((v) => v + 1);
  }, []);

  const { pointerHandlers } = usePointerInput({
    getCellRects: () => rectsRef.current,
    disabled: solved,
    onCellPress: (coord) => {
      onMove({ type: 'select', cell: toCell(coord.row, coord.col) });
    },
  });

  const selected = playState.selected;

  const renderCell = (row: number, col: number) => {
    const cell = toCell(row, col);
    const given = (puzzle.givens[cell] ?? 0) > 0;
    const value = playState.board[cell] ?? 0;
    const notes = playState.notes[cell] ?? 0;
    const isSelected = selected === cell;
    const inConflict = conflicts.has(cell);
    const boxR = Math.floor(row / BOX_H);
    const boxC = Math.floor(col / BOX_W);
    const thickRight = (col + 1) % BOX_W === 0 && col < SIZE - 1;
    const thickBottom = (row + 1) % BOX_H === 0 && row < SIZE - 1;
    const peek = solutionGrid?.[cell];

    return (
      <div
        className={[
          'lattice-cell',
          given ? 'lattice-cell--given' : '',
          isSelected ? 'lattice-cell--selected' : '',
          inConflict ? 'lattice-cell--conflict' : '',
          thickRight ? 'lattice-cell--box-r' : '',
          thickBottom ? 'lattice-cell--box-b' : '',
          `lattice-cell--band-${boxR}-${boxC}`,
        ]
          .filter(Boolean)
          .join(' ')}
        data-cell={cell}
      >
        {value > 0 ? (
          <span className={`lattice-cell__digit${given ? ' lattice-cell__digit--given' : ''}`}>
            {value}
          </span>
        ) : notes > 0 ? (
          <span className="lattice-cell__notes" aria-hidden>
            {[1, 2, 3, 4, 5, 6].map((d) => (
              <span key={d} className={hasNote(notes, d) ? 'is-on' : ''}>
                {hasNote(notes, d) ? d : ''}
              </span>
            ))}
          </span>
        ) : peek && revealSolution ? (
          <span className="lattice-cell__peek">{peek}</span>
        ) : null}
      </div>
    );
  };

  const padDigit = (digit: 1 | 2 | 3 | 4 | 5 | 6) => {
    if (solved) return;
    if (playState.notesMode) onMove({ type: 'toggleNote', digit });
    else onMove({ type: 'setDigit', digit });
  };

  return (
    <div
      className={`lattice-board${compact ? ' lattice-board--compact' : ''}${assistive ? ' lattice-board--assistive' : ''}`}
    >
      <GridBoard
        rows={SIZE}
        cols={SIZE}
        path={[]}
        renderCell={renderCell}
        onRectsChange={onRectsChange}
        pointerHandlers={pointerHandlers}
        className="lattice-board__grid"
        aria-label="Lattice grid"
      />

      <div className="lattice-toolbar" role="toolbar" aria-label="Lattice tools">
        <button
          type="button"
          className={`lattice-tool encore-focus-ring${playState.notesMode ? ' lattice-tool--active' : ''}`}
          onClick={() => onMove({ type: 'setNotesMode', on: !playState.notesMode })}
          disabled={solved}
        >
          Notes <span className="lattice-tool__state">{playState.notesMode ? 'ON' : 'OFF'}</span>
        </button>
        <button
          type="button"
          className="lattice-tool encore-focus-ring"
          onClick={() => onUndo()}
          disabled={solved || playState.history.length === 0}
        >
          Undo
        </button>
      </div>

      <div className="lattice-pad" role="group" aria-label="Digits">
        {([1, 2, 3, 4, 5, 6] as const).map((d) => (
          <button
            key={d}
            type="button"
            className="lattice-pad__btn encore-focus-ring"
            onClick={() => padDigit(d)}
            disabled={solved || selected == null}
          >
            {d}
          </button>
        ))}
        <button
          type="button"
          className="lattice-pad__btn lattice-pad__btn--util encore-focus-ring"
          onClick={() => onMove({ type: 'erase' })}
          disabled={solved || selected == null}
          aria-label="Erase"
        >
          ✕
        </button>
      </div>
    </div>
  );
}
