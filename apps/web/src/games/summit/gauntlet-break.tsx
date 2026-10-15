import type { CarrySlot } from '@encore/battle-engine';
import type { CompiledSet, FrozenTrainer } from '@encore/game-summit';
import { Sprite } from './slots/sprite.js';
import { useSkin } from './slots/registry.js';
import { summitSprites } from '@encore/game-summit';
import { prefetchSummitEngine } from './engine.js';
import { gauntletRulesText } from './summit-helpers.js';

export interface GauntletBreakProps {
  /** Every opponent in order (Elite Four, then the champion). */
  opponents: readonly FrozenTrainer[];
  /** Index of the battle about to start (1 = the second battle). */
  stage: number;
  team: readonly CompiledSet[];
  /** HP and PP each of the six brings into this battle. */
  carry: readonly CarrySlot[];
  /** Share of max HP restored between battles. */
  restore: number;
  /** Share of max HP a fainted Pokémon comes back with (0 = stays down). */
  revive: number;
  lead: number;
  disabled: boolean;
  onLead: (slot: number) => void;
  onStart: () => void;
}

/**
 * Between two gauntlet battles: the ladder so far, the six with the HP they
 * carry, and the lead for the next battle (only Pokémon still standing).
 * Reloading lands here too, so a gauntlet can be resumed between battles.
 */
export function GauntletBreak(props: GauntletBreakProps) {
  const { skin } = useSkin();
  const beaten = props.opponents[props.stage - 1];
  const next = props.opponents[props.stage]!;
  const champion = props.stage === props.opponents.length - 1;
  return (
    <section className="summit-gauntlet" aria-labelledby="summit-gauntlet-title">
      <p className="summit-gauntlet__eyebrow">
        Battle {props.stage + 1} of {props.opponents.length}
      </p>
      <h2 id="summit-gauntlet-title" className="summit-gauntlet__title">
        {beaten ? `${beaten.name} is beaten. ` : ''}
        {champion ? `Next, the Champion: ${next.name}.` : `Next: ${next.name}.`}
      </h2>
      <ol className="summit-gauntlet__ladder">
        {props.opponents.map((trainer, i) => {
          const sprite = summitSprites.trainerSprite(trainer.sprite);
          const state = i < props.stage ? 'done' : i === props.stage ? 'next' : 'later';
          return (
            <li
              key={trainer.id}
              className={`summit-gauntlet__rung summit-gauntlet__rung--${state}`}
            >
              {sprite.ok ? (
                <img src={sprite.url} alt="" width={48} height={48} loading="lazy" />
              ) : null}
              <span className="summit-gauntlet__rung-name">{trainer.name}</span>
              <span className="summit-gauntlet__rung-state">
                {state === 'done'
                  ? 'Beaten'
                  : state === 'next'
                    ? 'Up next'
                    : `${trainer.team.length} Pokémon`}
              </span>
            </li>
          );
        })}
      </ol>
      <p className="summit-gauntlet__lede">{gauntletRulesText(props.restore, props.revive)}</p>
      <ul className="summit-gauntlet__team">
        {props.team.map((set, slot) => {
          const carried = props.carry[slot];
          const hp = carried?.hp ?? set.stats.hp;
          const fainted = hp <= 0;
          const share = Math.round((hp / set.stats.hp) * 100);
          const lead = slot === props.lead;
          return (
            <li key={set.id}>
              <button
                type="button"
                className={`summit-gauntlet__mon encore-focus-ring${lead ? ' summit-gauntlet__mon--lead' : ''}`}
                aria-pressed={lead}
                disabled={fainted || props.disabled}
                onClick={() => props.onLead(slot)}
              >
                <Sprite species={set.species} style={skin.spriteStyle} scale={1} decorative />
                <span className="summit-gauntlet__mon-name">{set.name ?? set.species}</span>
                {fainted ? (
                  <span className="summit-gauntlet__mon-hp">Fainted</span>
                ) : (
                  <>
                    <span
                      className="summit-gauntlet__bar"
                      style={{ ['--summit-hp' as string]: `${share}%` }}
                      aria-hidden="true"
                    />
                    <span className="summit-gauntlet__mon-hp">
                      {hp} / {set.stats.hp} HP
                    </span>
                  </>
                )}
                {lead ? <span className="summit-gauntlet__mon-lead">Lead</span> : null}
              </button>
            </li>
          );
        })}
      </ul>
      <div className="summit-prebattle__actions">
        <button
          type="button"
          className="summit-button encore-focus-ring"
          disabled={props.disabled}
          onPointerEnter={prefetchSummitEngine}
          onFocus={prefetchSummitEngine}
          onClick={props.onStart}
        >
          Start battle {props.stage + 1}
        </button>
      </div>
    </section>
  );
}
