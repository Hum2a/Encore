import {
  conflictCells,
  type CrestMove,
  type CrestPlayState,
  type CrestPuzzle,
} from '@encore/game-crest';
import { GridBoard, usePointerInput, type CellRect } from '@encore/ui-kit';
import { useCallback, useMemo, useRef, useState } from 'react';
import { BETA_RULES, BETA_RULES_KEYS, crestGhostCells, useBetaRules } from './beta-grids-day.js';
import { BetaGridChrome, BetaRulesCard } from './beta-grids-chrome.js';
import './beta-grids-day.css';

export interface CrestBoardProps {
  puzzle: CrestPuzzle;
  playState: CrestPlayState;
  onMove: (move: CrestMove) => boolean | void;
  onUndo: () => void;
  solved: boolean;
  compact?: boolean;
  solution?: unknown;
  revealSolution?: boolean;
  assistive?: boolean;
}

const CHROME = 'beta-grid-chrome__btn encore-focus-ring';

export function CrestBoard({
  puzzle,
  playState,
  onMove,
  onUndo,
  solved,
  compact,
  revealSolution,
  solution,
  assistive,
}: CrestBoardProps) {
  const rectsRef = useRef<readonly CellRect[]>([]);
  const [, setRectsVersion] = useState(0);
  const conflicts = useMemo(
    () => conflictCells(playState.board, puzzle.size),
    [playState.board, puzzle.size],
  );
  const ghosts = useMemo(
    () => crestGhostCells(playState.board, puzzle.size),
    [playState.board, puzzle.size],
  );
  const rules = useBetaRules(BETA_RULES_KEYS.crest, playState.history.length > 0 || solved);
  const solutionGrid =
    revealSolution && solution && typeof solution === 'object' && 'grid' in solution
      ? (solution as { grid: number[] }).grid
      : null;
  const marks = playState.board.filter((v) => v === 1).length;

  const onRectsChange = useCallback((rects: readonly CellRect[]) => {
    rectsRef.current = rects;
    setRectsVersion((v) => v + 1);
  }, []);

  const { pointerHandlers } = usePointerInput({
    getCellRects: () => rectsRef.current,
    disabled: solved,
    onCellPress: (coord) => {
      const cell = coord.row * puzzle.size + coord.col;
      if ((puzzle.givens[cell] ?? 0) === 1) {
        onMove({ type: 'select', cell });
        return;
      }
      const value = (playState.board[cell] ?? 0) === 1 ? 0 : 1;
      onMove({ type: 'place', cell, value });
    },
  });

  return (
    <div
      className={`crest-board${compact ? ' crest-board--compact' : ''}${assistive ? ' crest-board--assistive' : ''}`}
    >
      <GridBoard
        rows={puzzle.size}
        cols={puzzle.size}
        path={[]}
        renderCell={(row, col) => {
          const cell = row * puzzle.size + col;
          const given = (puzzle.givens[cell] ?? 0) === 1;
          const marked = (playState.board[cell] ?? 0) === 1;
          const peek = solutionGrid?.[cell] === 1;
          return (
            <div
              className={[
                'crest-cell',
                given ? 'crest-cell--given' : '',
                ghosts.has(cell) ? 'crest-cell--ghost' : '',
                playState.selected === cell ? 'crest-cell--selected' : '',
                conflicts.has(cell) ? 'crest-cell--conflict' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              data-cell={cell}
              data-mark={marked ? '1' : '0'}
            >
              {marked ? (
                <span className={`crest-mark${given ? ' crest-mark--given' : ''}`} />
              ) : null}
              {!marked && peek ? <span className="crest-mark crest-mark--peek" /> : null}
            </div>
          );
        }}
        onRectsChange={onRectsChange}
        pointerHandlers={pointerHandlers}
        className="crest-board__grid"
        aria-label="Crest puzzle board"
      />
      <BetaGridChrome
        buttonClass={CHROME}
        canUndo={playState.history.length > 0}
        solved={solved}
        onUndo={onUndo}
        onReset={() => onMove({ type: 'reset' })}
        onHelp={rules.openHelp}
      />
      {rules.show ? (
        <BetaRulesCard title="Crest" steps={BETA_RULES.crest} onDismiss={rules.dismiss} />
      ) : null}
      <span className="sr-only" aria-live="polite">
        {solved ? 'Solved' : `Marks ${marks} of ${puzzle.size}`}
      </span>
    </div>
  );
}
