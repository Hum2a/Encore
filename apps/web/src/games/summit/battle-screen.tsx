import type { MoveView } from '@encore/battle-engine';
import { defensiveMultiplier, type CompiledSet } from '@encore/game-summit';
import { useEffect, useState } from 'react';
import { StatChanges } from './stat-changes.js';
import type { BattleView } from './battle-view.js';
import { useShinySlot } from './shiny-context.js';
import { useSkin } from './slots/registry.js';
import type { StageLocation } from './slots/stage.js';

export interface BattleScreenProps {
  view: BattleView;
  location: StageLocation;
  trainerName: string;
  /** Player and trainer sets by original slot (types, level, names). */
  team: readonly CompiledSet[];
  foeTeam: readonly CompiledSet[];
  /** Trainer slots the player has seen (others show as unknown pips). */
  seen: ReadonlySet<number>;
  generation: number;
  message: {
    text: string;
    announcement: string;
    assertive: boolean;
    pending: number;
    playing?: boolean;
  };
  moves: readonly MoveView[];
  /** Menus are disabled while the engine works or messages play. */
  disabled: boolean;
  onChoose?: (idx: number) => void;
  onAdvance?: () => void;
  onOpenSwitch?: () => void;
  canSwitch: boolean;
  switchHint?: string | null;
  describeMove?: (id: string) => string | null;
  damageRange?: (idx: number) => { min: number; max: number } | null;
}

/** Integer sprite scale: 1 on phones, 2 from 40rem up (never fractional). */
function useSpriteScale(): number {
  const query = '(min-width: 40rem)';
  const [wide, setWide] = useState(
    () => typeof window !== 'undefined' && window.matchMedia?.(query).matches === true,
  );
  useEffect(() => {
    const list = window.matchMedia?.(query);
    if (!list) return;
    const update = () => setWide(list.matches);
    list.addEventListener('change', update);
    return () => list.removeEventListener('change', update);
  }, []);
  return wide ? 2 : 1;
}

/** The battle layout: stage, HP boxes, pips, text box, moves and move info. */
export function BattleScreen(props: BattleScreenProps) {
  const { slots, skin } = useSkin();
  const { Stage, Sprite, HpBox, PartyPips, TextBox, MoveMenu, MoveInfo } = slots;
  const { view, team, foeTeam } = props;
  const [focused, setFocused] = useState(0);
  const scale = useSpriteScale();
  const ally = view.p.find((mon) => mon.slot === view.pa);
  const shinySlot = useShinySlot();
  const foe = view.r.find((mon) => mon.slot === view.ra);
  const foeSet = foe ? foeTeam[foe.slot] : undefined;
  const allySet = ally ? team[ally.slot] : undefined;
  const move = props.moves[Math.min(focused, props.moves.length - 1)] ?? null;
  const effectiveness =
    move && foeSet && move.category !== 'Status'
      ? defensiveMultiplier(props.generation, foeSet, move.type)
      : null;

  return (
    <div className="summit-battle">
      <Stage
        location={props.location}
        weather={view.weather}
        label={`Battle against ${props.trainerName}`}
        foe={
          foe ? (
            <Sprite
              species={foe.species}
              style={skin.spriteStyle}
              scale={scale}
              fainted={foe.fainted}
              decorative
              eager
            />
          ) : null
        }
        ally={
          ally ? (
            <Sprite
              species={ally.species}
              style={skin.spriteStyle}
              back
              shiny={ally.slot === shinySlot}
              scale={scale}
              fainted={ally.fainted}
              decorative
              eager
            />
          ) : null
        }
        foeHp={
          foe ? (
            <HpBox
              side="r"
              name={`${props.trainerName}'s ${foe.name}`}
              level={foeSet?.level ?? 100}
              hp={foe.hp}
              maxhp={foe.maxhp}
              status={foe.status}
              exact={false}
            />
          ) : null
        }
        allyHp={
          ally ? (
            <HpBox
              side="p"
              name={ally.name}
              level={allySet?.level ?? 100}
              hp={ally.hp}
              maxhp={ally.maxhp}
              status={ally.status}
              exact
            />
          ) : null
        }
      />
      <div className="summit-battle__effects">
        {ally ? <StatChanges generation={props.generation} mon={ally} label={ally.name} /> : null}
        {foe ? (
          <StatChanges
            generation={props.generation}
            mon={foe}
            label={`${props.trainerName}'s ${foe.name}`}
          />
        ) : null}
      </div>
      <details className="summit-collapse">
        <summary className="encore-focus-ring">Teams remaining</summary>
        <div className="summit-battle__pips">
          <PartyPips
            label="Your team"
            pips={view.p.map((mon) => (mon.fainted ? 'down' : 'standing'))}
          />
          <PartyPips
            label={`${props.trainerName}'s team`}
            pips={view.r.map((mon) =>
              mon.fainted ? 'down' : props.seen.has(mon.slot) ? 'standing' : 'unknown',
            )}
          />
        </div>
      </details>
      <TextBox
        text={props.message.text}
        announcement={props.message.announcement}
        assertive={props.message.assertive}
        pending={props.message.pending}
        playing={Boolean(props.message.playing)}
        {...(props.onAdvance ? { onAdvance: props.onAdvance } : {})}
      />
      <div className="summit-battle__controls">
        <MoveMenu
          moves={props.moves}
          disabled={props.disabled}
          focused={Math.min(focused, Math.max(0, props.moves.length - 1))}
          onFocusMove={setFocused}
          onChoose={(idx) => props.onChoose?.(idx)}
        />
        <details className="summit-collapse" open>
          <summary className="encore-focus-ring">Move details</summary>
          <MoveInfo
            move={move}
            effectiveness={effectiveness}
            damageRange={props.damageRange?.(focused) ?? null}
            description={move ? (props.describeMove?.(move.id) ?? null) : null}
          />
        </details>
        {props.onOpenSwitch ? (
          <div className="summit-battle__switch-wrap">
            <button
              type="button"
              className="summit-button summit-button--quiet encore-focus-ring summit-battle__switch"
              disabled={props.disabled || !props.canSwitch}
              onClick={props.onOpenSwitch}
              aria-keyshortcuts="S"
              aria-describedby={props.switchHint ? 'summit-switch-hint' : undefined}
            >
              Pokémon
            </button>
            {props.switchHint ? (
              <p className="summit-switch-hint" id="summit-switch-hint" role="status">
                {props.switchHint}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
