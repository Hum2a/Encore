import {
  conflictCells,
  type PolarMove,
  type PolarPlayState,
  type PolarPuzzle,
} from '@encore/game-polar';
import { GridBoard, usePointerInput, type CellRect } from '@encore/ui-kit';
import { useCallback, useMemo, useRef, useState } from 'react';
import {
  BETA_RULES,
  BETA_RULES_KEYS,
  balanceOverHalf,
  lineBalance,
  threeInARowCells,
  useBetaRules,
} from './beta-grids-day.js';
import { BetaGridChrome, BetaRulesCard } from './beta-grids-chrome.js';
import { useGridKeyboard } from './use-grid-keyboard.js';
import './beta-grids-day.css';

export interface PolarBoardProps {
  puzzle: PolarPuzzle;
  playState: PolarPlayState;
  onMove: (move: PolarMove) => boolean | void;
  onUndo: () => void;
  solved: boolean;
  onHelpVisibilityChange?: (open: boolean) => void;
  compact?: boolean;
  solution?: unknown;
  revealSolution?: boolean;
  assistive?: boolean;
}

const CHROME = 'beta-grid-chrome__btn polar-pad__btn encore-focus-ring';

export function PolarBoard({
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
}: PolarBoardProps) {
  const keyboard = useGridKeyboard(puzzle.size, puzzle.size, (cell) => {
    if (!solved) onMove({ type: 'select', cell });
  });
  const rectsRef = useRef<readonly CellRect[]>([]);
  const [, setRectsVersion] = useState(0);
  const [ruledOut, setRuledOut] = useState<Readonly<Record<number, boolean>>>({});
  const conflicts = useMemo(
    () => conflictCells(playState.board, puzzle.size),
    [playState.board, puzzle.size],
  );
  const runs = useMemo(
    () => new Set(threeInARowCells(playState.board, puzzle.size)),
    [playState.board, puzzle.size],
  );
  const rules = useBetaRules(
    BETA_RULES_KEYS.polar,
    playState.history.length > 0 || solved,
    onHelpVisibilityChange,
  );
  const solutionGrid =
    revealSolution && solution && typeof solution === 'object' && 'grid' in solution
      ? (solution as { grid: number[] }).grid
      : null;
  const filled = playState.board.filter((v) => v > 0).length;
  const size = puzzle.size;
  const rows = useMemo(
    () =>
      Array.from({ length: size }, (_, index) => lineBalance(playState.board, size, 'row', index)),
    [playState.board, size],
  );
  const cols = useMemo(
    () =>
      Array.from({ length: size }, (_, index) => lineBalance(playState.board, size, 'col', index)),
    [playState.board, size],
  );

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

  const toggleCannot = () => {
    const cell = playState.selected;
    if (solved || cell == null) return;
    if ((playState.board[cell] ?? 0) !== 0) return;
    setRuledOut((prev) => ({ ...prev, [cell]: !prev[cell] }));
  };

  const reset = () => {
    setRuledOut({});
    onMove({ type: 'reset' });
  };

  return (
    <div
      ref={keyboard.ref}
      className={`polar-board${compact ? ' polar-board--compact' : ''}${assistive ? ' polar-board--assistive' : ''}`}
      style={{ ['--polar-n' as string]: String(size) }}
    >
      <div className="polar-frame">
        <div className="polar-frame__board">
          <GridBoard
            rows={size}
            cols={size}
            path={[]}
            renderCell={(row, col) => {
              const cell = row * size + col;
              const given = (puzzle.givens[cell] ?? 0) > 0;
              const value = playState.board[cell] ?? 0;
              const peek = solutionGrid?.[cell];
              const flagged = value === 0 && ruledOut[cell] === true;
              return (
                <button
                  type="button"
                  data-grid-cell={cell}
                  tabIndex={(playState.selected ?? 0) === cell ? 0 : -1}
                  aria-label={`Row ${row + 1}, column ${col + 1}, ${value === 1 ? 'ink' : value === 2 ? 'open' : 'empty'}${given ? ', given' : ', editable'}${conflicts.has(cell) ? ', conflict' : ''}${flagged ? ', flagged' : ''}`}
                  aria-pressed={playState.selected === cell}
                  aria-disabled={solved || given}
                  onFocus={() => {
                    if (!solved && playState.selected !== cell) onMove({ type: 'select', cell });
                  }}
                  onKeyDown={(event) => {
                    if (event.altKey || event.ctrlKey || event.metaKey) return;
                    if (keyboard.navigate(event, cell) || solved) return;
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      onMove({ type: 'select', cell });
                    } else if (event.key === '1' || event.key === '2') {
                      event.preventDefault();
                      onMove({ type: 'place', cell, value: Number(event.key) as 1 | 2 });
                    } else if (
                      event.key === 'Backspace' ||
                      event.key === 'Delete' ||
                      event.key === '0'
                    ) {
                      event.preventDefault();
                      onMove({ type: 'place', cell, value: 0 });
                    } else if (event.key.toLowerCase() === 'x') {
                      event.preventDefault();
                      toggleCannot();
                    }
                  }}
                  className={[
                    'polar-cell',
                    given ? 'polar-cell--given' : '',
                    playState.selected === cell ? 'polar-cell--selected' : '',
                    conflicts.has(cell) ? 'polar-cell--conflict' : '',
                    runs.has(cell) ? 'polar-cell--run' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  data-cell={cell}
                  data-value={value}
                >
                  {value === 1 ? <span className="polar-tile polar-tile--ink" /> : null}
                  {value === 2 ? <span className="polar-tile polar-tile--open" /> : null}
                  {flagged ? (
                    <span className="polar-ruleout" aria-label="Cannot be">
                      x
                    </span>
                  ) : null}
                  {value === 0 && peek === 1 ? (
                    <span className="polar-tile polar-tile--peek-ink" />
                  ) : null}
                  {value === 0 && peek === 2 ? (
                    <span className="polar-tile polar-tile--peek-open" />
                  ) : null}
                </button>
              );
            }}
            onRectsChange={onRectsChange}
            pointerHandlers={pointerHandlers}
            className="polar-board__grid"
            aria-label="Polar puzzle board"
          />
        </div>
        <div className="polar-frame__rows">
          {rows.map((balance, index) => (
            <span
              key={`row-${index}`}
              className={`polar-balance__count${balanceOverHalf(balance) ? ' polar-balance__count--over' : ''}`}
              aria-label={`Row ${index + 1}: ${balance.ink} ink, ${balance.open} open`}
            >
              {balance.ink}/{balance.open}
            </span>
          ))}
        </div>
        <div className="polar-frame__cols">
          {cols.map((balance, index) => (
            <span
              key={`col-${index}`}
              className={`polar-balance__count${balanceOverHalf(balance) ? ' polar-balance__count--over' : ''}`}
              aria-label={`Column ${index + 1}: ${balance.ink} ink, ${balance.open} open`}
            >
              {balance.ink}/{balance.open}
            </span>
          ))}
        </div>
      </div>
      <p className="beta-grid-alert" role="status" aria-live="polite">
        {runs.size > 0 ? 'Three in a row.' : ''}
      </p>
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
          className="polar-pad__btn encore-focus-ring"
          onClick={toggleCannot}
          disabled={
            solved || playState.selected == null || (playState.board[playState.selected] ?? 0) !== 0
          }
        >
          Cannot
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
      <BetaGridChrome
        hosted={Boolean(compact)}
        buttonClass={CHROME}
        canUndo={playState.history.length > 0}
        solved={solved}
        onUndo={onUndo}
        onReset={reset}
        onHelp={rules.openHelp}
      />
      {rules.show ? (
        <BetaRulesCard title="Polar" steps={BETA_RULES.polar} onDismiss={rules.dismiss} />
      ) : null}
      <span className="sr-only" aria-live="polite">
        {solved ? 'Solved' : `Filled ${filled} of ${size * size}`}
      </span>
    </div>
  );
}
