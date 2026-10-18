import {
  BOX_H,
  BOX_W,
  SIZE,
  allConflicts,
  hasNote,
  toCell,
  type LatticeMove,
  type LatticePlayState,
  type LatticePuzzle,
} from '@encore/game-lattice';
import { GridBoard, usePointerInput, type CellRect } from '@encore/ui-kit';
import { useCallback, useMemo, useRef, useState } from 'react';
import {
  BETA_RULES,
  BETA_RULES_KEYS,
  digitRemaining,
  focusHouse,
  sameDigitCells,
  useBetaRules,
} from './beta-grids-day.js';
import { BetaGridChrome, BetaRulesCard } from './beta-grids-chrome.js';
import { useGridKeyboard } from './use-grid-keyboard.js';
import './beta-grids-day.css';

export interface LatticeBoardProps {
  puzzle: LatticePuzzle;
  playState: LatticePlayState;
  onMove: (move: LatticeMove) => boolean | void;
  onUndo: () => void;
  solved: boolean;
  onHelpVisibilityChange?: (open: boolean) => void;
  compact?: boolean;
  solution?: unknown;
  revealSolution?: boolean;
  shakeToken?: number;
  assistive?: boolean;
  haptics?: boolean;
  illegalShake?: boolean;
  sfx?: { enabled: boolean; volume: number; tone: 'soft' | 'bright' | 'arcade' };
}

const CHROME = 'beta-grid-chrome__btn lattice-tool encore-focus-ring';

export function LatticeBoard({
  puzzle,
  playState,
  onMove,
  onUndo,
  solved,
  onHelpVisibilityChange,
  compact,
  revealSolution,
  solution,
  assistive,
}: LatticeBoardProps) {
  const keyboard = useGridKeyboard(SIZE, SIZE, (cell) => {
    if (!solved) onMove({ type: 'select', cell });
  });
  const rectsRef = useRef<readonly CellRect[]>([]);
  const [, setRectsVersion] = useState(0);
  const conflicts = useMemo(() => allConflicts(playState.board), [playState.board]);
  const rules = useBetaRules(
    BETA_RULES_KEYS.lattice,
    playState.history.length > 0 || solved,
    onHelpVisibilityChange,
  );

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
  const selectedDigit = selected == null ? 0 : (playState.board[selected] ?? 0);
  const house = useMemo(() => (selected == null ? null : focusHouse(selected)), [selected]);
  const sameDigits = useMemo(
    () => new Set(sameDigitCells(playState.board, selectedDigit)),
    [playState.board, selectedDigit],
  );
  const remaining = useMemo(
    () => [1, 2, 3, 4, 5, 6].map((digit) => digitRemaining(playState.board, digit)),
    [playState.board],
  );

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
      <button
        type="button"
        data-grid-cell={cell}
        tabIndex={(selected ?? 0) === cell ? 0 : -1}
        aria-label={`Row ${row + 1}, column ${col + 1}, ${value || 'empty'}${given ? ', given' : ', editable'}${inConflict ? ', conflict' : ''}${notes ? `, notes ${[1, 2, 3, 4, 5, 6].filter((d) => hasNote(notes, d)).join(', ')}` : ''}`}
        aria-pressed={isSelected}
        aria-disabled={solved || given}
        onFocus={() => {
          if (!solved && selected !== cell) onMove({ type: 'select', cell });
        }}
        onKeyDown={(event) => {
          if (event.altKey || event.ctrlKey || event.metaKey) return;
          if (keyboard.navigate(event, cell) || solved) return;
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            onMove({ type: 'select', cell });
          } else if (/^[1-6]$/.test(event.key)) {
            event.preventDefault();
            onMove({
              type: playState.notesMode ? 'toggleNote' : 'setDigit',
              digit: Number(event.key) as 1 | 2 | 3 | 4 | 5 | 6,
            });
          } else if (event.key === 'Backspace' || event.key === 'Delete') {
            event.preventDefault();
            onMove({ type: 'erase' });
          } else if (event.key.toLowerCase() === 'n') {
            event.preventDefault();
            onMove({ type: 'setNotesMode', on: !playState.notesMode });
          }
        }}
        className={[
          'lattice-cell',
          given ? 'lattice-cell--given' : '',
          house?.has(cell) ? 'lattice-cell--house' : '',
          sameDigits.has(cell) ? 'lattice-cell--same' : '',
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
      </button>
    );
  };

  const padDigit = (digit: 1 | 2 | 3 | 4 | 5 | 6) => {
    if (solved) return;
    if (playState.notesMode) onMove({ type: 'toggleNote', digit });
    else onMove({ type: 'setDigit', digit });
  };

  return (
    <div
      ref={keyboard.ref}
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

      <p className="beta-grid-alert" role="status" aria-live="polite">
        {conflicts.size > 0 ? 'A digit repeats in a row, column, or box.' : ''}
      </p>

      <div className="lattice-toolbar" role="toolbar" aria-label="Lattice tools">
        <button
          type="button"
          className={`lattice-tool encore-focus-ring${playState.notesMode ? ' lattice-tool--active' : ''}`}
          onClick={() => onMove({ type: 'setNotesMode', on: !playState.notesMode })}
          disabled={solved}
        >
          Notes <span className="lattice-tool__state">{playState.notesMode ? 'ON' : 'OFF'}</span>
        </button>
      </div>

      <div className="lattice-pad" role="group" aria-label="Digits">
        {([1, 2, 3, 4, 5, 6] as const).map((d, index) => (
          <button
            key={d}
            type="button"
            className="lattice-pad__btn encore-focus-ring"
            onClick={() => padDigit(d)}
            disabled={solved || selected == null}
            aria-label={`Digit ${d}, ${remaining[index]} left`}
          >
            <span>{d}</span>
            <span className="lattice-pad__count">{remaining[index]}</span>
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

      <BetaGridChrome
        hosted={Boolean(compact)}
        buttonClass={CHROME}
        canUndo={playState.history.length > 0}
        solved={solved}
        onUndo={onUndo}
        onReset={() => onMove({ type: 'reset' })}
        onHelp={rules.openHelp}
      />

      {rules.show ? (
        <BetaRulesCard title="Lattice" steps={BETA_RULES.lattice} onDismiss={rules.dismiss} />
      ) : null}
    </div>
  );
}
