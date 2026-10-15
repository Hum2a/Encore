import type { MoveView } from '@encore/battle-engine';
import { typeIconId } from '@encore/game-summit';
import { useRef, type KeyboardEvent } from 'react';
import { TypeBadge } from './type-badge.js';

export interface MoveMenuProps {
  moves: readonly MoveView[];
  /** True while the engine works or messages play. */
  disabled?: boolean;
  focused: number;
  onFocusMove: (idx: number) => void;
  onChoose: (idx: number) => void;
}

const STEP: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -2, ArrowDown: 2 };

/** 2x2 move grid. Arrow keys move between moves; Enter or Space chooses. */
export function MoveMenu({ moves, disabled, focused, onFocusMove, onChoose }: MoveMenuProps) {
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const delta = STEP[event.key];
    if (delta === undefined) return;
    event.preventDefault();
    const next = Math.max(0, Math.min(moves.length - 1, focused + delta));
    onFocusMove(next);
    buttons.current[next]?.focus();
  };
  return (
    <div className="summit-moves" role="group" aria-label="Moves" onKeyDown={onKeyDown}>
      {moves.map((move, idx) => (
        <button
          key={`${move.id}-${idx}`}
          ref={(el) => {
            buttons.current[idx] = el;
          }}
          type="button"
          className="summit-move encore-focus-ring"
          style={{ borderColor: `var(--summit-type-${typeIconId(move.type)})` }}
          disabled={disabled || move.disabled}
          tabIndex={idx === focused ? 0 : -1}
          aria-describedby="summit-move-info"
          onFocus={() => onFocusMove(idx)}
          onMouseEnter={() => onFocusMove(idx)}
          onClick={() => onChoose(idx)}
        >
          <span className="summit-move__key" aria-hidden="true">
            {idx + 1}
          </span>
          <span className="summit-move__name">{move.name}</span>
          <span className="summit-move__meta">
            <TypeBadge type={move.type} small />
            <span className="summit-move__pp">
              PP {move.pp}/{move.maxpp}
            </span>
          </span>
        </button>
      ))}
    </div>
  );
}
