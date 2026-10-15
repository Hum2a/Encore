import {
  NATURES,
  STAT_IDS,
  statLabel,
  type CompiledSet,
  type StatTable,
} from '@encore/game-summit';
import {
  buildCustomSet,
  customSetProblems,
  EV_TOTAL_LIMIT,
  legalItems,
  legalSpecies,
  type CustomSetInput,
} from '@encore/game-summit/legality';
import { useMemo, useState } from 'react';

const fill = (n: number): StatTable => ({ hp: n, atk: n, def: n, spa: n, spd: n, spe: n });
const NATURE_NAMES = Object.keys(NATURES).map((n) => n[0]!.toUpperCase() + n.slice(1));

/**
 * The v2 custom set builder (sandbox only): any species we have Gen 3 art
 * for, with its Gen 3 abilities, learnable moves, any Gen 3 item, a nature
 * and EVs, checked against the legality data before it can join the team.
 * This module (and its data) is its own lazy chunk.
 */
export default function SetBuilder({
  id,
  onAdd,
  onCancel,
}: {
  /** Id for the new set (`custom-N`). */
  id: string;
  onAdd: (set: CompiledSet) => void;
  onCancel: () => void;
}) {
  const species = useMemo(() => legalSpecies(), []);
  const items = useMemo(() => legalItems(), []);
  const [speciesId, setSpeciesId] = useState(species[0]!.id);
  const current = species.find((s) => s.id === speciesId) ?? species[0]!;
  const [ability, setAbility] = useState(current.abilities[0]!.id);
  const [item, setItem] = useState<string | null>('leftovers');
  const [nature, setNature] = useState('Serious');
  const [evs, setEvs] = useState<StatTable>(fill(0));
  const [moves, setMoves] = useState<string[]>(['', '', '', '']);

  const chooseSpecies = (next: string) => {
    const s = species.find((x) => x.id === next)!;
    setSpeciesId(next);
    setAbility(s.abilities[0]!.id);
    setMoves(['', '', '', '']);
  };
  const input: CustomSetInput = {
    species: speciesId,
    ability,
    item,
    nature,
    evs,
    ivs: fill(31),
    moves: moves.filter(Boolean),
  };
  const problems = customSetProblems(input);
  const total = STAT_IDS.reduce((sum, stat) => sum + (evs[stat] || 0), 0);

  return (
    <section className="summit-setbuilder" aria-labelledby="summit-setbuilder-title">
      <h2 id="summit-setbuilder-title" className="summit-section-title">
        Build a set (Gen 3)
      </h2>
      <p className="summit-setbuilder__lede">
        Moves are checked one by one against what the Pokémon (or its earlier forms) can learn in
        Gen 3. Event-only combinations are not checked.
      </p>
      <div className="summit-setbuilder__grid">
        <label>
          Pokémon
          <select
            className="encore-focus-ring"
            value={speciesId}
            onChange={(e) => chooseSpecies(e.target.value)}
          >
            {species.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Ability
          <select
            className="encore-focus-ring"
            value={ability}
            onChange={(e) => setAbility(e.target.value)}
          >
            {current.abilities.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Item
          <select
            className="encore-focus-ring"
            value={item ?? ''}
            onChange={(e) => setItem(e.target.value || null)}
          >
            <option value="">None</option>
            {items.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Nature
          <select
            className="encore-focus-ring"
            value={nature}
            onChange={(e) => setNature(e.target.value)}
          >
            {NATURE_NAMES.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
      </div>
      <fieldset className="summit-setbuilder__moves">
        <legend>Moves</legend>
        {moves.map((move, slot) => (
          <select
            key={slot}
            aria-label={`Move ${slot + 1}`}
            className="encore-focus-ring"
            value={move}
            onChange={(e) =>
              setMoves((list) => list.map((m, i) => (i === slot ? e.target.value : m)))
            }
          >
            <option value="">(none)</option>
            {current.moves.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} ({m.type})
              </option>
            ))}
          </select>
        ))}
      </fieldset>
      <fieldset className="summit-setbuilder__evs">
        <legend>
          EVs ({total} of {EV_TOTAL_LIMIT})
        </legend>
        {STAT_IDS.map((stat) => (
          <label key={stat}>
            {statLabel(stat)}
            <input
              className="encore-focus-ring"
              type="number"
              inputMode="numeric"
              min={0}
              max={252}
              step={4}
              value={evs[stat]}
              onChange={(e) =>
                setEvs((current) => ({
                  ...current,
                  [stat]: Math.trunc(Number(e.target.value) || 0),
                }))
              }
            />
          </label>
        ))}
      </fieldset>
      {problems.length ? (
        <ul className="summit-setbuilder__problems" role="status">
          {problems.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      ) : null}
      <div className="summit-sandbox__actions">
        <button
          type="button"
          className="summit-button encore-focus-ring"
          disabled={problems.length > 0}
          onClick={() => onAdd(buildCustomSet(input, id))}
        >
          Add to my team
        </button>
        <button
          type="button"
          className="summit-button summit-button--quiet encore-focus-ring"
          onClick={onCancel}
        >
          Cancel
        </button>
      </div>
    </section>
  );
}
