import { isRungWord, type RungMove, type RungPlayState, type RungPuzzle } from '@encore/game-rung';
import { useEffect, useState } from 'react';
import {
  BETA_RULES,
  BETA_RULES_KEYS,
  changedLetterLabel,
  classifyRungStep,
  letterChanges,
  useBetaRules,
} from './beta-grids-day.js';
import { BetaGridChrome, BetaRulesCard } from './beta-grids-chrome.js';
import './beta-grids-day.css';

export interface RungBoardProps {
  puzzle: RungPuzzle;
  playState: RungPlayState;
  onMove: (move: RungMove) => boolean | void;
  onUndo: () => void;
  solved: boolean;
  onHelpVisibilityChange?: (open: boolean) => void;
  assistive?: boolean;
  compact?: boolean;
}

const CHROME = 'beta-grid-chrome__btn encore-focus-ring';

export function RungBoard({
  puzzle,
  playState,
  onMove,
  onUndo,
  solved,
  onHelpVisibilityChange,
  assistive,
  compact,
}: RungBoardProps) {
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [notice, setNotice] = useState('');
  const signature = playState.words.join('|');
  const rules = useBetaRules(
    BETA_RULES_KEYS.rung,
    playState.history.length > 0 || solved,
    onHelpVisibilityChange,
  );

  useEffect(() => {
    setDrafts({});
    setNotice('');
  }, [signature]);

  const filled = playState.words.filter((word, index) => {
    if (index === 0 || index === puzzle.length - 1) return false;
    return word.length === 4;
  }).length;

  const shownAt = (index: number) => drafts[index] ?? playState.words[index] ?? '';

  return (
    <div className={`rung-board${assistive ? ' rung-board--assistive' : ''}`}>
      <ol className="rung-list" aria-label="Rung ladder">
        {playState.words.map((word, index) => {
          const locked = index === 0 || index === puzzle.length - 1;
          const shown = shownAt(index);
          const previous = index > 0 ? shownAt(index - 1) : '';
          const delta = index > 0 ? changedLetterLabel(previous, shown) : '';
          const changed = new Set(
            previous.length === shown.length
              ? letterChanges(previous, shown).map((change) => change.index)
              : [],
          );
          return (
            <li key={index} className={`rung-row${locked ? ' rung-row--locked' : ''}`}>
              {delta ? <p className="rung-delta">{delta}</p> : null}
              {locked ? (
                <span className="rung-word">
                  {word.split('').map((letter, letterIndex) => (
                    <span
                      key={letterIndex}
                      className={
                        changed.has(letterIndex)
                          ? 'rung-letter rung-letter--changed'
                          : 'rung-letter'
                      }
                    >
                      {letter}
                    </span>
                  ))}
                </span>
              ) : (
                <input
                  className="rung-input encore-focus-ring"
                  aria-label={`Rung ${index + 1}`}
                  value={shown}
                  maxLength={4}
                  disabled={solved}
                  autoCapitalize="characters"
                  spellCheck={false}
                  onFocus={() => onMove({ type: 'select', index })}
                  onChange={(event) => {
                    const next = event.target.value
                      .toUpperCase()
                      .replace(/[^A-Z]/g, '')
                      .slice(0, 4);
                    setDrafts((prev) => ({ ...prev, [index]: next }));
                    if (next.length < 4) {
                      setNotice('');
                      return;
                    }
                    const above = playState.words[index - 1] ?? '';
                    const below = playState.words[index + 1] ?? '';
                    const step = classifyRungStep(above, next, below, isRungWord(next));
                    if (step.kind !== 'ok') {
                      setNotice(step.copy);
                      return;
                    }
                    setNotice('');
                    onMove({ type: 'setWord', index, word: next });
                  }}
                />
              )}
            </li>
          );
        })}
      </ol>
      <p className="beta-grid-alert" role="status" aria-live="polite">
        {notice}
      </p>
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
        <BetaRulesCard title="Rung" steps={BETA_RULES.rung} onDismiss={rules.dismiss} />
      ) : null}
      <span className="sr-only" aria-live="polite">
        {solved ? 'Solved' : `Rungs filled ${filled} of ${puzzle.length - 2}`}
      </span>
    </div>
  );
}
