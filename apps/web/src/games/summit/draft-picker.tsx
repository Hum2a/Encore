import type { CompiledSet } from '@encore/game-summit';
import { getRuleset } from '@encore/game-summit';
import { latestChallenge } from '@encore/game-summit/challenges';
import { useMemo, useState } from 'react';
import { draftCoverageSummary } from './coverage-summary.js';
import { quadWeaknessWarning, sharedQuadWeaknesses } from './qol-wave.js';
import {
  draftDisplayOrder,
  draftTypeOptions,
  type DraftRoleFilter,
  type DraftSort,
  type DraftTypeFilter,
} from './draft-picker-utils.js';
import { challengeLegalityHint } from './rule-cards.js';
import { useSkin } from './slots/registry.js';
import { TypeBadge } from './slots/type-badge.js';

export interface DraftPickerProps {
  offer: readonly CompiledSet[];
  pick: number;
  /** Offer indices already kept (changing a draft before the battle). */
  initial?: readonly number[];
  disabled?: boolean;
  onConfirm: (picks: number[]) => void;
  /** Challenge id for legality tooltips and coverage gen. */
  gameId?: string;
  ruleset?: string;
}

const ROLE_LABEL: Record<Exclude<DraftRoleFilter, 'all'>, string> = {
  physical: 'Physical',
  special: 'Special',
  support: 'Support',
};

/**
 * Draft days (S12): the offer, with each set's moves, item and ability. Picks
 * are kept in the order chosen, which becomes the team order. Confirming
 * saves a `draft` move; the lead is picked next, as on any day.
 */
export function DraftPicker({
  offer,
  pick,
  initial = [],
  disabled,
  onConfirm,
  gameId,
  ruleset = 'gen3',
}: DraftPickerProps) {
  const { slots } = useSkin();
  const [picks, setPicks] = useState<number[]>([...initial]);
  const [typeFilter, setTypeFilter] = useState<DraftTypeFilter>('all');
  const [roleFilter, setRoleFilter] = useState<DraftRoleFilter>('all');
  const [sort, setSort] = useState<DraftSort>('offer');
  const [draftTab, setDraftTab] = useState<'offer' | 'coverage'>('offer');
  const typeOptions = useMemo(() => draftTypeOptions(offer), [offer]);
  const visible = useMemo(
    () => draftDisplayOrder(offer, sort, typeFilter, roleFilter),
    [offer, sort, typeFilter, roleFilter],
  );
  const challenge = gameId ? latestChallenge(gameId) : null;
  const legality = challenge
    ? challengeLegalityHint(challenge)
    : `Legal in this challenge: ${ruleset.replace(/^gen/i, 'Gen ')} singles.`;
  const generation = (() => {
    try {
      return getRuleset(ruleset).generation;
    } catch {
      return 3;
    }
  })();
  const coverage = useMemo(
    () => draftCoverageSummary(picks.map((i) => offer[i]!).filter(Boolean), generation),
    [picks, offer, generation],
  );
  const pickedSets = picks.map((i) => offer[i]!).filter(Boolean);
  const quad = useMemo(
    () => quadWeaknessWarning(sharedQuadWeaknesses(pickedSets, generation)),
    [pickedSets, generation],
  );

  const toggle = (i: number) =>
    setPicks((current) =>
      current.includes(i)
        ? current.filter((p) => p !== i)
        : current.length < pick
          ? [...current, i]
          : current,
    );

  const undoLast = () => setPicks((current) => current.slice(0, -1));
  const clearAll = () => setPicks([]);

  return (
    <section className="summit-draft" aria-labelledby="summit-draft-title">
      <h2 id="summit-draft-title" className="summit-section-title">
        Draft your team
      </h2>
      <p className="summit-draft__lede" aria-live="polite">
        Keep {pick} of the {offer.length} on offer ({picks.length} of {pick} picked). The order you
        pick is your team order.
      </p>
      <div className="summit-draft__tabs" role="tablist" aria-label="Draft view">
        <button
          type="button"
          className="summit-lb__tab encore-focus-ring"
          role="tab"
          aria-selected={draftTab === 'offer'}
          onClick={() => setDraftTab('offer')}
        >
          Offer
        </button>
        <button
          type="button"
          className="summit-lb__tab encore-focus-ring"
          role="tab"
          aria-selected={draftTab === 'coverage'}
          onClick={() => setDraftTab('coverage')}
        >
          Coverage
        </button>
      </div>
      {draftTab === 'coverage' ? (
        <div className="summit-rule-coverage" role="status">
          <p>Types you cannot hit super-effectively:</p>
          {coverage.coverageGaps.length ? (
            <ul className="summit-draft__coverage-gaps">
              {coverage.coverageGaps.map((type) => (
                <li key={type}>
                  <TypeBadge type={type} />
                </li>
              ))}
            </ul>
          ) : (
            <p>Every listed type has a super-effective answer on this draft.</p>
          )}
          {quad ? <p>{quad}</p> : null}
        </div>
      ) : null}
      <div className="summit-draft__toolbar">
        <div className="summit-draft__typekeys" role="group" aria-label="Type keyboard">
          <button
            type="button"
            className="summit-draft__typekey encore-focus-ring"
            aria-pressed={typeFilter === 'all'}
            disabled={disabled}
            onClick={() => setTypeFilter('all')}
          >
            All
          </button>
          {typeOptions.map((t) => (
            <button
              key={t}
              type="button"
              className="summit-draft__typekey encore-focus-ring"
              aria-pressed={typeFilter === t}
              disabled={disabled}
              onClick={() => setTypeFilter(t)}
            >
              <TypeBadge type={t} small />
            </button>
          ))}
        </div>
        <label className="summit-draft__filter">
          <span>Role</span>
          <select
            className="encore-focus-ring"
            value={roleFilter}
            disabled={disabled}
            onChange={(e) => setRoleFilter(e.target.value as DraftRoleFilter)}
          >
            <option value="all">All roles</option>
            {(Object.keys(ROLE_LABEL) as Array<Exclude<DraftRoleFilter, 'all'>>).map((role) => (
              <option key={role} value={role}>
                {ROLE_LABEL[role]}
              </option>
            ))}
          </select>
        </label>
        <label className="summit-draft__filter">
          <span>Sort</span>
          <select
            className="encore-focus-ring"
            value={sort}
            disabled={disabled}
            onChange={(e) => setSort(e.target.value as DraftSort)}
          >
            <option value="offer">Offer order</option>
            <option value="speed">Speed (high first)</option>
            <option value="bst">BST (high first)</option>
          </select>
        </label>
      </div>
      {visible.length === 0 ? (
        <p className="summit-draft__empty" role="status">
          No sets match these filters.
        </p>
      ) : null}
      {picks.length > 0 && quad && draftTab !== 'coverage' ? (
        <p className="summit-rule-coverage" role="status">
          {quad}
        </p>
      ) : null}
      <ul className="summit-draft__offer">
        {visible.map((i) => {
          const set = offer[i]!;
          const picked = picks.includes(i);
          return (
            <li key={set.id}>
              <button
                type="button"
                className="summit-draft__set encore-focus-ring"
                aria-pressed={picked}
                title={legality}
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
                <span className="summit-draft__meta">
                  Spe {set.stats.spe} · BST {set.bst}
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
      <div className="summit-draft__actions">
        <button
          type="button"
          className="summit-button summit-button--quiet encore-focus-ring"
          disabled={disabled || picks.length === 0}
          onClick={undoLast}
        >
          Undo last pick
        </button>
        <button
          type="button"
          className="summit-button summit-button--quiet encore-focus-ring"
          disabled={disabled || picks.length === 0}
          onClick={clearAll}
        >
          Clear all
        </button>
        <button
          type="button"
          className="summit-button encore-focus-ring"
          disabled={disabled || picks.length !== pick}
          onClick={() => onConfirm(picks)}
        >
          Keep these {pick}
        </button>
      </div>
    </section>
  );
}
