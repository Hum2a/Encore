import type { CompiledSet } from '@encore/game-summit';
import { useState } from 'react';
import { useSkin } from './slots/registry.js';
import { TypeBadge } from './slots/type-badge.js';

export interface DraftPickerProps {
  offer: readonly CompiledSet[];
  pick: number;
  /** Offer indices already kept (changing a draft before the battle). */
  initial?: readonly number[];
  disabled?: boolean;
  onConfirm: (picks: number[]) => void;
}

/**
 * Draft days (S12): the offer, with each set's moves, item and ability. Picks
 * are kept in the order chosen, which becomes the team order. Confirming
 * saves a `draft` move; the lead is picked next, as on any day.
 */
export function DraftPicker({ offer, pick, initial = [], disabled, onConfirm }: DraftPickerProps) {
  const { slots } = useSkin();
  const [picks, setPicks] = useState<number[]>([...initial]);
  const toggle = (i: number) =>
    setPicks((current) =>
      current.includes(i)
        ? current.filter((p) => p !== i)
        : current.length < pick
          ? [...current, i]
          : current,
    );
  return (
    <section className="summit-draft" aria-labelledby="summit-draft-title">
      <h2 id="summit-draft-title" className="summit-section-title">
        Draft your team
      </h2>
      <p className="summit-draft__lede" aria-live="polite">
        Keep {pick} of the {offer.length} on offer ({picks.length} of {pick} picked). The order you
        pick is your team order.
      </p>
      <ul className="summit-draft__offer">
        {offer.map((set, i) => {
          const picked = picks.includes(i);
          return (
            <li key={set.id}>
              <button
                type="button"
                className="summit-draft__set encore-focus-ring"
                aria-pressed={picked}
                disabled={disabled || (!picked && picks.length >= pick)}
                onClick={() => toggle(i)}
              >
                <slots.Sprite species={set.species} decorative />
                <span className="summit-draft__name">
                  {set.name ?? set.species}
                  {picked ? (
                    <span className="summit-draft__order"> (#{picks.indexOf(i) + 1})</span>
                  ) : null}
                </span>
                <span className="summit-draft__types">
                  {set.types.map((t) => (
                    <TypeBadge key={t} type={t} />
                  ))}
                </span>
                <span className="summit-draft__detail">
                  {set.item ? `${set.item.name}, ` : ''}
                  {set.ability.name}
                </span>
                <span className="summit-draft__detail">
                  {set.moves.map((m) => m.name).join(', ')}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        className="summit-button encore-focus-ring"
        disabled={disabled || picks.length !== pick}
        onClick={() => onConfirm(picks)}
      >
        Keep these {pick}
      </button>
    </section>
  );
}
