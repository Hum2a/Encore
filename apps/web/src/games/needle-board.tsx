import { type NeedleMove, type NeedlePlayState, type NeedlePuzzle } from '@encore/game-needle';

export interface NeedleBoardProps {
  puzzle: NeedlePuzzle;
  playState: NeedlePlayState;
  onMove: (move: NeedleMove) => boolean | void;
  onUndo: () => void;
  solved: boolean;
  assistive?: boolean;
}

export function NeedleBoard({ puzzle, playState, onMove, solved, assistive }: NeedleBoardProps) {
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
      <span className="sr-only" aria-live="polite">
        {solved ? 'Solved' : `Choices left ${puzzle.choices.length - playState.eliminated.length}`}
      </span>
    </div>
  );
}
