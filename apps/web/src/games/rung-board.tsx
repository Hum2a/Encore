import { type RungMove, type RungPlayState, type RungPuzzle } from '@encore/game-rung';
import { useEffect, useState } from 'react';

export interface RungBoardProps {
  puzzle: RungPuzzle;
  playState: RungPlayState;
  onMove: (move: RungMove) => boolean | void;
  onUndo: () => void;
  solved: boolean;
  assistive?: boolean;
}

export function RungBoard({ puzzle, playState, onMove, solved, assistive }: RungBoardProps) {
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const signature = playState.words.join('|');

  useEffect(() => {
    setDrafts({});
  }, [signature]);

  const filled = playState.words.filter((word, index) => {
    if (index === 0 || index === puzzle.length - 1) return false;
    return word.length === 4;
  }).length;

  return (
    <div className={`rung-board${assistive ? ' rung-board--assistive' : ''}`}>
      <ol className="rung-list" aria-label="Rung ladder">
        {playState.words.map((word, index) => {
          const locked = index === 0 || index === puzzle.length - 1;
          const shown = drafts[index] ?? word;
          return (
            <li key={index} className={`rung-row${locked ? ' rung-row--locked' : ''}`}>
              {locked ? (
                <span className="rung-word">{word}</span>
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
                    if (next.length === 4) onMove({ type: 'setWord', index, word: next });
                  }}
                />
              )}
            </li>
          );
        })}
      </ol>
      <span className="sr-only" aria-live="polite">
        {solved ? 'Solved' : `Rungs filled ${filled} of ${puzzle.length - 2}`}
      </span>
    </div>
  );
}
