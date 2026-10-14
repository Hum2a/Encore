import type { ReactNode } from 'react';
import { summitText, type CompiledSet, type FrozenTrainer } from '@encore/game-summit';
import { Link } from 'react-router-dom';
import { prefetchSummitEngine } from './engine.js';
import { useShinySlot } from './shiny-context.js';
import { useSkin } from './slots/registry.js';
import { speedOrder } from './summit-helpers.js';

export function SpeedStrip({
  team,
  foes,
  trainerName,
}: {
  team: readonly CompiledSet[];
  foes: readonly CompiledSet[];
  trainerName: string;
}) {
  const order = speedOrder(team, foes);
  return (
    <section className="summit-speed" aria-labelledby="summit-speed-title">
      <h3 id="summit-speed-title" className="summit-section-title">
        Speed check
      </h3>
      <p className="summit-speed__lede">Fastest first. Ties are decided at random in battle.</p>
      <ol className="summit-speed__list">
        {order.map((entry) => (
          <li
            key={`${entry.side}-${entry.name}`}
            className={`summit-speed__item summit-speed__item--${entry.side}`}
          >
            <span className="summit-speed__name">{entry.name}</span>
            <span className="summit-speed__value">{entry.speed}</span>
            <span className="summit-speed__side">{entry.side === 'you' ? 'You' : trainerName}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

export interface PreBattleProps {
  gameId: string;
  team: readonly CompiledSet[];
  trainer: FrozenTrainer;
  ruleset: string;
  lead: number;
  practice: boolean;
  /** A past day from the archive (never counts toward streaks). */
  archive?: boolean;
  date: string | null;
  disabled: boolean;
  onLead: (slot: number) => void;
  onStart: () => void;
  /** Coach slot (S12); the board owns the advice and the journaled move. */
  coach?: ReactNode;
}

export function PreBattle(props: PreBattleProps) {
  const { slots, skin } = useSkin();
  const shinySlot = useShinySlot();
  const describe = (kind: 'species' | 'abilities' | 'items' | 'moves', id: string) =>
    summitText.describe(props.ruleset, kind, id);
  return (
    <div className="summit-prebattle">
      <section aria-labelledby="summit-six-title">
        <h2 id="summit-six-title" className="summit-section-title">
          {props.practice
            ? 'Your practice six'
            : props.archive
              ? `The six for ${props.date ?? 'that day'}`
              : 'Today’s six'}
        </h2>
        {shinySlot !== null && props.team[shinySlot] ? (
          <p className="summit-notice summit-shiny" role="status">
            Shiny day: today your {props.team[shinySlot].species} sparkles. It is just for looks.
          </p>
        ) : null}
        <p className="summit-prebattle__lede">
          Pick your lead, then start. Once the battle starts the lead is locked
          {props.practice
            ? '.'
            : props.archive
              ? '. Archive battles never change your streak.'
              : ' and today’s attempt cannot be restarted.'}
        </p>
        <div className="summit-cards">
          {props.team.map((set, slot) => (
            <slots.TeamCard
              key={set.id}
              set={set}
              describe={describe}
              spriteStyle={skin.spriteStyle}
              isLead={slot === props.lead}
              shiny={slot === shinySlot}
              onSetLead={() => props.onLead(slot)}
            />
          ))}
        </div>
      </section>
      <div className="summit-prebattle__actions">
        <button
          type="button"
          className="summit-button encore-focus-ring"
          disabled={props.disabled}
          onPointerEnter={prefetchSummitEngine}
          onFocus={prefetchSummitEngine}
          onClick={props.onStart}
        >
          Start battle
        </button>
        {props.practice || !props.date ? null : (
          <Link
            className="summit-button summit-button--quiet encore-focus-ring"
            to={`/${props.gameId}/practice?today=${props.date}`}
          >
            {props.archive ? 'Practice this six' : 'Practice today’s six'}
          </Link>
        )}
      </div>
      {props.coach}
      <SpeedStrip team={props.team} foes={props.trainer.team} trainerName={props.trainer.name} />
      <section aria-labelledby="summit-foe-title">
        <h2 id="summit-foe-title" className="summit-section-title">
          {props.trainer.name}&apos;s team
        </h2>
        <div className="summit-cards">
          {props.trainer.team.map((set) => (
            <slots.TeamCard
              key={set.id}
              set={set}
              describe={describe}
              spriteStyle={skin.spriteStyle}
              owner={props.trainer.name}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
