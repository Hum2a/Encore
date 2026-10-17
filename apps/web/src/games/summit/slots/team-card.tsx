import { STAT_IDS, statLabel, type CompiledSet } from '@encore/game-summit';
import { GlossaryPop } from '../glossary-pop.js';
import { Sprite } from './sprite.js';
import { CategoryBadge, TypeBadge } from './type-badge.js';

export interface TeamCardProps {
  set: CompiledSet;
  /** Own description text (`summitText.describe`). */
  describe: (kind: 'species' | 'abilities' | 'items' | 'moves', id: string) => string | null;
  spriteStyle?: string;
  isLead?: boolean;
  onSetLead?: () => void;
  /** Trainer cards are read-only and labelled as such. */
  owner?: string;
  compact?: boolean;
  /** Cosmetic shiny day: draw this one shiny. */
  shiny?: boolean;
}

export function TeamCard({
  set,
  shiny,
  describe,
  spriteStyle,
  isLead,
  onSetLead,
  owner,
  compact,
}: TeamCardProps) {
  const title = set.name ?? set.species;
  // Gen 1 sets have no ability or item and one Special stat.
  const gb = set.ability.id === 'noability';
  const stats = gb ? STAT_IDS.filter((stat) => stat !== 'spd') : STAT_IDS;
  const label = (stat: (typeof STAT_IDS)[number]) =>
    gb && stat === 'spa' ? 'Spc' : statLabel(stat);
  return (
    <article
      className={`summit-teamcard${isLead ? ' summit-teamcard--lead' : ''}${compact ? ' summit-teamcard--compact' : ''}`}
      aria-label={owner ? `${owner}'s ${title}` : title}
    >
      <header className="summit-teamcard__head">
        <Sprite
          species={set.species}
          style={spriteStyle}
          shiny={Boolean(shiny)}
          scale={1}
          decorative
        />
        <div>
          <h3 className="summit-teamcard__name">{title}</h3>
          <div className="summit-teamcard__types">
            {set.types.map((type) => (
              <TypeBadge key={type} type={type} small />
            ))}
          </div>
        </div>
        {isLead ? <span className="summit-teamcard__lead-badge">Lead</span> : null}
      </header>
      <details className="summit-collapse" open={!compact}>
        <summary className="encore-focus-ring">Moves, stats and equipment</summary>
        {gb ? null : (
          <dl className="summit-teamcard__traits">
            <div>
              <dt>Ability</dt>
              <dd>
                <GlossaryPop
                  kind="ability"
                  label={set.ability.name}
                  body={describe('abilities', set.ability.id)}
                />
              </dd>
            </div>
            <div>
              <dt>Item</dt>
              <dd>
                {set.item ? (
                  <GlossaryPop
                    kind="item"
                    label={set.item.name}
                    body={describe('items', set.item.id)}
                  />
                ) : (
                  'None'
                )}
              </dd>
            </div>
          </dl>
        )}
        <table className="summit-teamcard__stats">
          <caption className="summit-visually-hidden">Stats at level {set.level}</caption>
          <thead>
            <tr>
              {stats.map((stat) => (
                <th key={stat} scope="col">
                  {label(stat)}
                </th>
              ))}
              <th scope="col">BST</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              {stats.map((stat) => (
                <td key={stat}>{set.stats[stat]}</td>
              ))}
              <td>{set.bst}</td>
            </tr>
          </tbody>
        </table>
        <ul className="summit-teamcard__moves">
          {set.moves.map((move) => (
            <li key={move.id}>
              <span className="summit-teamcard__move-name">{move.name}</span>
              <TypeBadge type={move.type} small />
              <CategoryBadge category={move.category} />
              <span className="summit-teamcard__move-stats">
                {move.power > 0 ? `${move.power} pow` : 'Status'} /{' '}
                {move.accuracy === true ? 'never misses' : `${move.accuracy}%`} / {move.pp} PP
              </span>
              {compact ? null : (
                <span className="summit-teamcard__move-desc">{describe('moves', move.id)}</span>
              )}
            </li>
          ))}
        </ul>
      </details>
      {onSetLead ? (
        <button
          type="button"
          className="summit-button summit-button--quiet encore-focus-ring"
          aria-pressed={!!isLead}
          onClick={onSetLead}
        >
          {isLead ? 'Leading' : 'Set as lead'}
        </button>
      ) : null}
    </article>
  );
}
