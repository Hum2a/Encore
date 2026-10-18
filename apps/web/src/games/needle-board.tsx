import { type NeedleMove, type NeedlePlayState, type NeedlePuzzle } from '@encore/game-needle';
import { BETA_RULES, BETA_RULES_KEYS, useBetaRules } from './beta-grids-day.js';
import { BetaGridChrome, BetaRulesCard } from './beta-grids-chrome.js';
import './beta-grids-day.css';

export interface NeedleBoardProps {
  puzzle: NeedlePuzzle;
  playState: NeedlePlayState;
  onMove: (move: NeedleMove) => boolean | void;
  onUndo: () => void;
  solved: boolean;
  onHelpVisibilityChange?: (open: boolean) => void;
  assistive?: boolean;
  compact?: boolean;
}

const CHROME = 'beta-grid-chrome__btn needle-choice encore-focus-ring';

export function NeedleBoard({
  puzzle,
  playState,
  onMove,
  onUndo,
  solved,
  onHelpVisibilityChange,
  assistive,
  compact,
}: NeedleBoardProps) {
  const rules = useBetaRules(
    BETA_RULES_KEYS.needle,
    playState.history.length > 0 || solved,
    onHelpVisibilityChange,
  );

  return (
    <div className={`needle-board${assistive ? ' needle-board--assistive' : ''}`}>
      <ul className="needle-members" aria-label="Clue words">
        {puzzle.members.map((word) => (
          <li key={word} className="needle-chip">
            {word}
          </li>
        ))}
      </ul>
      <div className="needle-choices" role="group" aria-label="Category choices">
        {puzzle.choices.map((label, index) => {
          const eliminated = playState.eliminated.includes(index);
          const picked = playState.picked === index;
          return (
            <button
              key={label}
              type="button"
              className={`needle-choice encore-focus-ring${picked ? ' needle-choice--picked' : ''}${eliminated ? ' needle-choice--out' : ''}`}
              disabled={solved || eliminated}
              onClick={() => onMove({ type: 'choose', index })}
            >
              {label}
            </button>
          );
        })}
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
        <BetaRulesCard title="Needle" steps={BETA_RULES.needle} onDismiss={rules.dismiss} />
      ) : null}
      <span className="sr-only" aria-live="polite">
        {solved ? 'Solved' : `Choices left ${puzzle.choices.length - playState.eliminated.length}`}
      </span>
    </div>
  );
}
