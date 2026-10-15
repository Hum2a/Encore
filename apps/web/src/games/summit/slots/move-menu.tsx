import type { MoveView } from '@encore/battle-engine';
import { typeIconId } from '@encore/game-summit';
import { useRef, type KeyboardEvent } from 'react';
import {
  effectivenessChipLabel,
  moveHasStab,
} from './labels.js';
import { TypeBadge } from './type-badge.js';

export interface MoveMenuProps {
  moves: readonly MoveView[];
  /** True while the engine works or messages play. */
  disabled?: boolean;
  focused: number;
  onFocusMove: (idx: number) => void;
  onChoose: (idx: number) => void;
  /** Attacking Pokémon types (STAB chips). */
  userTypes?: readonly string[];
  /** Type multiplier vs the active foe per move slot. */
  effectiveness?: (idx: number) => number | null;
  /** Expected damage % when the damage-ranges pref is on (B11). */
  damageRange?: (idx: number) => { min: number; max: number } | null;
}

const STEP: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -2, ArrowDown: 2 };

/** 2x2 move grid. Arrow keys move between moves; Enter or Space chooses. */
function effectClass(multiplier: number): string {
  if (multiplier === 0) return 'none';
  if (multiplier < 1) return 'weak';
  return multiplier > 1 ? 'super' : 'normal';
}

export function MoveMenu({
  moves,
  disabled,
  focused,
  onFocusMove,
  onChoose,
  userTypes = [],
  effectiveness,
  damageRange,
}: MoveMenuProps) {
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
    <div
      className="summit-moves summit-touch-moves"
      role="group"
      aria-label="Moves"
      onKeyDown={onKeyDown}
    >
      {moves.map((move, idx) => {
        const eff =
          move.category !== 'Status' && effectiveness ? effectiveness(idx) : null;
        const effKind = eff !== null ? effectClass(eff) : null;
        const effLabel = eff !== null ? effectivenessChipLabel(eff) : null;
        const stab =
          move.category !== 'Status' && moveHasStab(move.type, userTypes) ? 'STAB' : null;
        const range =
          move.category !== 'Status' && eff !== 0 && damageRange ? damageRange(idx) : null;
        const chipId = `summit-move-chips-${idx}`;
        return (
          <button
            key={`${move.id}-${idx}`}
            ref={(el) => {
              buttons.current[idx] = el;
            }}
            type="button"
            className="summit-move summit-touch-move encore-focus-ring"
            style={{ borderColor: `var(--summit-type-${typeIconId(move.type)})` }}
            disabled={disabled || move.disabled}
            tabIndex={idx === focused ? 0 : -1}
            aria-describedby={
              stab || effLabel ? `${chipId} summit-move-info` : 'summit-move-info'
            }
            onFocus={() => onFocusMove(idx)}
            onMouseEnter={() => onFocusMove(idx)}
            onClick={() => onChoose(idx)}
          >
            <span className="summit-move__key" aria-hidden="true">
              {idx + 1}
            </span>
            <span className="summit-move__name">{move.name}</span>
            {range ? (
              <span className="summit-move__forecast">
                {range.min}-{range.max}% HP
              </span>
            ) : null}
            <span className="summit-move__meta">
              <TypeBadge type={move.type} small />
              <span className="summit-move__pp">
                PP {move.pp}/{move.maxpp}
              </span>
            </span>
            {stab || effLabel ? (
              <span className="summit-move__chips" id={chipId}>
                {stab ? (
                  <span className="summit-move__chip summit-move__chip--stab summit-a11y-eff summit-a11y-eff--stab">
                    {stab}
                  </span>
                ) : null}
                {effLabel && effKind ? (
                  <span
                    className={`summit-move__chip summit-move__chip--${effKind} summit-a11y-eff summit-a11y-eff--${effKind}`}
                  >
                    <span className="summit-a11y-eff__mark" aria-hidden="true" />
                    {effLabel}
                  </span>
                ) : null}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
