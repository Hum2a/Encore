import type { MoveView } from '@encore/battle-engine';
import { typeIconId } from '@encore/game-summit';
import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { forecastEstimateLabel } from '../qol-wave.js';
import { effectivenessChipLabel, moveHasStab } from './labels.js';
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
  /** Move glossary text. Long-press opens it without choosing the move (SU01). */
  glossary?: (idx: number) => string | null;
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
  glossary,
}: MoveMenuProps) {
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);
  const hold = useRef<number | null>(null);
  const held = useRef(false);
  const [glossaryIdx, setGlossaryIdx] = useState<number | null>(null);
  const clearHold = () => {
    if (hold.current !== null) window.clearTimeout(hold.current);
    hold.current = null;
  };
  const onPointerDown = (idx: number) => (event: PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;
    held.current = false;
    clearHold();
    hold.current = window.setTimeout(() => {
      held.current = true;
      setGlossaryIdx(idx);
    }, 450);
  };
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
        const eff = move.category !== 'Status' && effectiveness ? effectiveness(idx) : null;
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
            aria-describedby={stab || effLabel ? `${chipId} summit-move-info` : 'summit-move-info'}
            onFocus={() => onFocusMove(idx)}
            onMouseEnter={() => onFocusMove(idx)}
            onPointerDown={onPointerDown(idx)}
            onPointerUp={clearHold}
            onPointerLeave={clearHold}
            onPointerCancel={clearHold}
            onContextMenu={(event) => {
              if (!glossary) return;
              event.preventDefault();
              setGlossaryIdx(idx);
            }}
            onClick={() => {
              if (held.current) {
                held.current = false;
                return;
              }
              onChoose(idx);
            }}
          >
            <span className="summit-move__key" aria-hidden="true">
              {idx + 1}
            </span>
            <span className="summit-move__name">{move.name}</span>
            {range ? (
              <span className="summit-move__forecast" title="Estimate, not a promised roll">
                {forecastEstimateLabel(range.min, range.max)}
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
      {glossaryIdx !== null && glossary?.(glossaryIdx) ? (
        <p className="summit-move-glossary" role="note">
          <span className="summit-move-glossary__label">{moves[glossaryIdx]?.name}</span>{' '}
          {glossary(glossaryIdx)}{' '}
          <button
            type="button"
            className="summit-link-button encore-focus-ring"
            onClick={() => setGlossaryIdx(null)}
          >
            Close glossary
          </button>
        </p>
      ) : null}
    </div>
  );
}
