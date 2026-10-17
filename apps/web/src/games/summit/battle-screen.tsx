import type { MoveView } from '@encore/battle-engine';
import { defensiveMultiplier, statStageMultiplier, type CompiledSet } from '@encore/game-summit';
import { useEffect, useRef, useState } from 'react';
import { collapseOpenPref, useSummitPrefs } from '../../lib/game-prefs.js';
import { useSummitQolPrefs } from './qol-local.js';
import { fieldRuleLine, speedCalloutCopy, switchAnnouncement } from './qol-wave.js';
import { StatChanges } from './stat-changes.js';
import type { BattleView } from './battle-view.js';
import { useShinySlot } from './shiny-context.js';
import { prefersReducedMotion } from './slots/motion.js';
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
    /** Dense-turn one-liner (B10). */
    denseLine?: string | null;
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
  /** Type multiplier vs the active foe (forecast when available). */
  moveEffectiveness?: (idx: number) => number | null;
  /** Show compact damage on move buttons (damage-ranges pref). */
  showMoveForecast?: boolean;
  /** Trick Room is active, so the speed note flips (SU03). */
  trickRoom?: boolean;
  /** Tap a fainted party pip to scroll the log (SU02). */
  onFaintedPip?: (name: string) => void;
}

const STATUS_CHIP: Record<string, string> = {
  par: 'PAR',
  slp: 'SLP',
  frz: 'FRZ',
  brn: 'BRN',
  psn: 'PSN',
  tox: 'TOX',
};

const WEATHER_CHIP: Record<string, string> = {
  RainDance: 'Rain',
  SunnyDay: 'Sun',
  Sandstorm: 'Sand',
  Hail: 'Hail',
  snow: 'Snow',
};

function effectiveSpeed(
  set: CompiledSet | undefined,
  mon: { boosts: Record<string, number> },
  generation: number,
): number | null {
  if (!set) return null;
  const stage = mon.boosts.spe ?? 0;
  return Math.floor(set.stats.spe * statStageMultiplier('spe', stage, generation));
}

function BattleFieldChips({
  view,
  trainerName,
  ally,
  foe,
}: {
  view: BattleView;
  trainerName: string;
  ally?: { status: string; name: string };
  foe?: { status: string; name: string };
}) {
  const chips: Array<{ key: string; label: string; kind: string }> = [];
  if (view.weather) {
    const label = WEATHER_CHIP[view.weather] ?? view.weather;
    chips.push({ key: 'weather', label, kind: 'weather' });
  }
  for (const condition of view.conditions.p) {
    const terrain = fieldRuleLine(condition) ? condition : null;
    chips.push({
      key: `p-${condition}`,
      label: terrain ?? `Your ${condition}`,
      kind: terrain ? 'weather' : 'screen',
    });
  }
  for (const condition of view.conditions.r) {
    const terrain = fieldRuleLine(condition) ? condition : null;
    chips.push({
      key: `r-${condition}`,
      label: terrain ?? `${trainerName} ${condition}`,
      kind: terrain ? 'weather' : 'screen',
    });
  }
  if (ally?.status && STATUS_CHIP[ally.status]) {
    chips.push({
      key: 'ally-status',
      label: `${ally.name} ${STATUS_CHIP[ally.status]}`,
      kind: 'status',
    });
  }
  if (foe?.status && STATUS_CHIP[foe.status]) {
    chips.push({
      key: 'foe-status',
      label: `${foe.name} ${STATUS_CHIP[foe.status]}`,
      kind: 'status',
    });
  }
  const [openRule, setOpenRule] = useState<string | null>(null);
  if (!chips.length) return null;
  const rule = openRule ? fieldRuleLine(openRule) : null;
  return (
    <div className="summit-field-chips" role="list" aria-label="Field effects">
      {chips.map((chip) => {
        const line = fieldRuleLine(chip.label);
        if (!line) {
          return (
            <span
              key={chip.key}
              className={`summit-field-chip summit-field-chip--${chip.kind}`}
              role="listitem"
            >
              {chip.label}
            </span>
          );
        }
        return (
          <button
            key={chip.key}
            type="button"
            className={`summit-field-chip summit-field-chip--${chip.kind} summit-field-chip--button encore-focus-ring`}
            role="listitem"
            aria-expanded={openRule === chip.label}
            onClick={() => setOpenRule((current) => (current === chip.label ? null : chip.label))}
          >
            {chip.label}
          </button>
        );
      })}
      {rule ? (
        <p className="summit-field-chip__rule" role="note">
          {rule}
        </p>
      ) : null}
    </div>
  );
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
  const { prefs, updatePrefs } = useSummitPrefs();
  const qol = useSummitQolPrefs();
  const [focused, setFocused] = useState(0);
  const [teamOpen, setTeamOpen] = useState(() => collapseOpenPref(prefs, 'teamRemaining') ?? false);
  const [moveDetailsOpen, setMoveDetailsOpen] = useState(
    () => collapseOpenPref(prefs, 'moveDetails') ?? true,
  );
  const [statOpen, setStatOpen] = useState(() => collapseOpenPref(prefs, 'statChanges') ?? true);
  const [speedNote, setSpeedNote] = useState<{
    text: string;
    tone: 'fast' | 'slow' | 'tie';
  } | null>(null);
  const [switchLive, setSwitchLive] = useState('');
  /** Z03: brief crown / ball-shake on switch-in (off under reduced motion). */
  const [switchFx, setSwitchFx] = useState<{ ally: boolean; foe: boolean }>({
    ally: false,
    foe: false,
  });
  const prevActive = useRef({ pa: view.pa, ra: view.ra, turn: view.turn });
  const leadMarked = useRef(false);
  const scale = useSpriteScale();
  const ally = view.p.find((mon) => mon.slot === view.pa);
  const shinySlot = useShinySlot();
  const foe = view.r.find((mon) => mon.slot === view.ra);
  const motionOk = prefs.animations && !prefersReducedMotion();
  const foeSet = foe ? foeTeam[foe.slot] : undefined;
  const allySet = ally ? team[ally.slot] : undefined;
  const move = props.moves[Math.min(focused, props.moves.length - 1)] ?? null;
  const effectiveness =
    move && foeSet && move.category !== 'Status'
      ? (props.moveEffectiveness?.(focused) ??
        defensiveMultiplier(props.generation, foeSet, move.type))
      : null;

  useEffect(() => {
    const saved = collapseOpenPref(prefs, 'teamRemaining');
    if (saved !== undefined) setTeamOpen(saved);
  }, [prefs]);
  useEffect(() => {
    const saved = collapseOpenPref(prefs, 'moveDetails');
    if (saved !== undefined) setMoveDetailsOpen(saved);
  }, [prefs]);
  useEffect(() => {
    const saved = collapseOpenPref(prefs, 'statChanges');
    if (saved !== undefined) setStatOpen(saved);
  }, [prefs]);

  useEffect(() => {
    if (props.disabled) return;
    const prev = prevActive.current;
    const allySwitched = prev.pa !== view.pa;
    const foeSwitched = prev.ra !== view.ra;
    const switched = allySwitched || foeSwitched;
    prevActive.current = { pa: view.pa, ra: view.ra, turn: view.turn };
    let fxTimer: number | undefined;
    if (motionOk && switched) {
      setSwitchFx({ ally: allySwitched, foe: foeSwitched });
      fxTimer = window.setTimeout(() => setSwitchFx({ ally: false, foe: false }), 700);
    }
    if (switched && ally && foe) {
      const you = effectiveSpeed(allySet, ally, props.generation);
      const them = effectiveSpeed(foeSet, foe, props.generation);
      if (you !== null && them !== null) {
        setSpeedNote(speedCalloutCopy(you, them, foe.name, props.trickRoom === true));
      }
    }
    if (allySwitched && ally) setSwitchLive(switchAnnouncement(ally.name));
    return () => {
      if (fxTimer !== undefined) window.clearTimeout(fxTimer);
    };
  }, [
    props.disabled,
    view.pa,
    view.ra,
    view.turn,
    ally,
    foe,
    allySet,
    foeSet,
    props.generation,
    props.trickRoom,
    motionOk,
  ]);

  useEffect(() => {
    if (leadMarked.current || !ally || !motionOk) return;
    leadMarked.current = true;
    setSwitchFx((fx) => ({ ...fx, ally: true }));
    const timer = window.setTimeout(() => setSwitchFx((fx) => ({ ...fx, ally: false })), 900);
    return () => window.clearTimeout(timer);
  }, [ally, motionOk]);

  useEffect(() => {
    if (!speedNote) return;
    const timer = window.setTimeout(() => setSpeedNote(null), 4500);
    return () => window.clearTimeout(timer);
  }, [speedNote]);

  const persistCollapse = (id: 'teamRemaining' | 'moveDetails' | 'statChanges', open: boolean) => {
    updatePrefs({ collapseOpen: { ...prefs.collapseOpen, [id]: open } });
  };

  const moveEffectiveness = (idx: number) => {
    const m = props.moves[idx];
    if (!m || m.category === 'Status' || !foeSet) return null;
    return props.moveEffectiveness?.(idx) ?? defensiveMultiplier(props.generation, foeSet, m.type);
  };

  return (
    <div
      className={`summit-battle${qol.prefs.battleDensity === 'compact' ? ' summit-battle--compact' : ''}`}
    >
      <Stage
        location={props.location}
        weather={view.weather}
        label={`Battle against ${props.trainerName}`}
        foe={
          foe ? (
            <span
              className={`summit-delight-sprite${switchFx.foe ? ' summit-delight-sprite--shake' : ''}`}
            >
              <Sprite
                species={foe.species}
                style={skin.spriteStyle}
                scale={scale}
                fainted={foe.fainted}
                decorative
                eager
              />
            </span>
          ) : null
        }
        ally={
          ally ? (
            <span
              className={`summit-delight-sprite${switchFx.ally ? ' summit-delight-sprite--shake' : ''}${switchFx.ally ? ' summit-delight-sprite--lead' : ''}`}
            >
              {switchFx.ally ? (
                <span className="summit-delight-crown" aria-hidden="true">
                  ★
                </span>
              ) : null}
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
            </span>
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
              numericPercent={qol.prefs.hpNumericPercent}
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
              numericPercent={qol.prefs.hpNumericPercent}
            />
          ) : null
        }
      />
      <BattleFieldChips
        view={view}
        trainerName={props.trainerName}
        {...(ally ? { ally: { status: ally.status, name: ally.name } } : {})}
        {...(foe ? { foe: { status: foe.status, name: foe.name } } : {})}
      />
      {speedNote ? (
        <p className={`summit-speed-note summit-speed-note--${speedNote.tone}`} role="status">
          {speedNote.text}
        </p>
      ) : null}
      <div className="summit-battle__effects">
        {ally ? (
          <StatChanges
            generation={props.generation}
            mon={ally}
            label={ally.name}
            open={statOpen}
            onToggle={(open) => {
              setStatOpen(open);
              persistCollapse('statChanges', open);
            }}
          />
        ) : null}
        {foe ? (
          <StatChanges
            generation={props.generation}
            mon={foe}
            label={`${props.trainerName}'s ${foe.name}`}
            open={statOpen}
            onToggle={(open) => {
              setStatOpen(open);
              persistCollapse('statChanges', open);
            }}
          />
        ) : null}
      </div>
      <details
        className="summit-collapse"
        open={teamOpen}
        onToggle={(event) => {
          const open = event.currentTarget.open;
          setTeamOpen(open);
          persistCollapse('teamRemaining', open);
        }}
      >
        <summary className="encore-focus-ring">Teams remaining</summary>
        <div className="summit-battle__pips">
          <PartyPips
            label="Your team"
            names={view.p.map((mon) => mon.name)}
            pips={view.p.map((mon) => (mon.fainted ? 'down' : 'standing'))}
            {...(props.onFaintedPip ? { onFainted: (_i, name) => props.onFaintedPip?.(name) } : {})}
          />
          <PartyPips
            label={`${props.trainerName}'s team`}
            names={view.r.map((mon) => mon.name)}
            pips={view.r.map((mon) =>
              mon.fainted ? 'down' : props.seen.has(mon.slot) ? 'standing' : 'unknown',
            )}
            {...(props.onFaintedPip ? { onFainted: (_i, name) => props.onFaintedPip?.(name) } : {})}
          />
        </div>
      </details>
      <TextBox
        text={props.message.text}
        announcement={props.message.announcement}
        assertive={props.message.assertive}
        pending={props.message.pending}
        playing={Boolean(props.message.playing)}
        textSpeed={prefs.textSpeed}
        instantText={prefs.instantText}
        denseLine={props.message.denseLine ?? null}
        {...(props.onAdvance ? { onAdvance: props.onAdvance } : {})}
      />
      <div className="summit-battle__controls summit-touch-actions">
        <MoveMenu
          moves={props.moves}
          disabled={props.disabled}
          focused={Math.min(focused, Math.max(0, props.moves.length - 1))}
          onFocusMove={setFocused}
          onChoose={(idx) => props.onChoose?.(idx)}
          userTypes={allySet?.types ?? []}
          effectiveness={moveEffectiveness}
          {...(props.showMoveForecast && props.damageRange
            ? { damageRange: props.damageRange }
            : {})}
          glossary={(idx) => {
            const id = props.moves[idx]?.id;
            return id ? (props.describeMove?.(id) ?? null) : null;
          }}
        />
        <details
          className="summit-collapse"
          open={moveDetailsOpen}
          onToggle={(event) => {
            const open = event.currentTarget.open;
            setMoveDetailsOpen(open);
            persistCollapse('moveDetails', open);
          }}
        >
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
      <p className="summit-visually-hidden" role="status" aria-live="polite">
        {switchLive}
      </p>
    </div>
  );
}
