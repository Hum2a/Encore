import type { ReactNode } from 'react';
import {
  coachAdvice,
  getRuleset,
  summitText,
  type CompiledSet,
  type FrozenTrainer,
} from '@encore/game-summit';
import { latestChallenge } from '@encore/game-summit/challenges';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { collapseOpenPref, useSummitPrefs } from '../../lib/game-prefs.js';
import { prefetchSummitEngine, useSummitEnginePrefetch } from './engine.js';
import { entryTeam, loadHallOfFame } from './hall-of-fame-store.js';
import { softRecommendedLead, sameLeadAsLastWin } from './lead-hints.js';
import { initialFoePreviewOpen, markFoePreviewSeen } from './pre-battle-foe-preview.js';
import { RuleCardList, RulesetGlance } from './rule-card.js';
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
    <details className="summit-speed summit-collapse">
      <summary className="encore-focus-ring">Speed check</summary>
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
    </details>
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
  const { prefs, updatePrefs } = useSummitPrefs();
  const enginePrefetch = useSummitEnginePrefetch();
  const [foePreviewOpen, setFoePreviewOpen] = useState(() =>
    initialFoePreviewOpen(props.gameId, prefs),
  );
  const [compareA, setCompareA] = useState(0);
  const [compareB, setCompareB] = useState(Math.min(1, Math.max(0, props.team.length - 1)));
  const challenge = latestChallenge(props.gameId);

  useEffect(() => {
    const saved = collapseOpenPref(prefs, 'foePreview');
    if (saved !== undefined) setFoePreviewOpen(saved);
  }, [prefs]);

  const onFoePreviewToggle = (open: boolean) => {
    setFoePreviewOpen(open);
    updatePrefs({ collapseOpen: { ...prefs.collapseOpen, foePreview: open } });
    if (!open) markFoePreviewSeen(props.gameId);
  };

  const describe = (kind: 'species' | 'abilities' | 'items' | 'moves', id: string) =>
    summitText.describe(props.ruleset, kind, id);

  const startDisabled = props.disabled || enginePrefetch === 'loading';

  const softHint = useMemo(() => {
    try {
      const gen = getRuleset(props.ruleset).generation;
      const modifiers = challenge?.modifiers.includes('inverse')
        ? ([{ kind: 'inverse' as const }] as const)
        : [];
      const advice = coachAdvice(props.team, props.trainer, gen, [...modifiers]);
      return softRecommendedLead(advice, props.lead);
    } catch {
      return null;
    }
  }, [props.team, props.trainer, props.ruleset, props.lead, challenge]);

  const sameLead = useMemo(() => {
    try {
      const entries = loadHallOfFame();
      const last = entries.find((e) => e.challengeId === props.gameId);
      if (!last) return null;
      const team = entryTeam(last);
      const leadSpecies = team?.find((m) => m.lead)?.species ?? null;
      return sameLeadAsLastWin(entries, props.gameId, props.team, leadSpecies);
    } catch {
      return null;
    }
  }, [props.gameId, props.team]);

  const shinySet = shinySlot !== null ? props.team[shinySlot] : null;

  return (
    <div className="summit-prebattle">
      {challenge ? (
        <section className="summit-rule-preamble" aria-label="Challenge rules">
          <RulesetGlance challenge={challenge} />
          <RuleCardList challenge={challenge} />
        </section>
      ) : null}
      <section aria-labelledby="summit-six-title">
        <h2 id="summit-six-title" className="summit-section-title">
          {props.practice
            ? 'Your practice six'
            : props.archive
              ? `The six for ${props.date ?? 'that day'}`
              : 'Today’s six'}
        </h2>
        {shinySet ? (
          <div className="summit-rule-shiny" role="status">
            <p className="summit-rule-shiny__title">Shiny day</p>
            <p className="summit-rule-shiny__body">
              Your {shinySet.species} sparkles today. Shiny here is cosmetic only - same stats,
              moves and battle rules.
            </p>
          </div>
        ) : null}
        <p className="summit-prebattle__lede">
          Pick your lead, then start. Once the battle starts the lead is locked
          {props.practice
            ? '.'
            : props.archive
              ? '. Archive battles never change your streak.'
              : ' and today’s attempt cannot be restarted.'}
        </p>
        {softHint ? (
          <p className="summit-rule-lead-hint" role="note">
            Soft tip (free): {softHint.species} - {softHint.reason}{' '}
            <button
              type="button"
              className="summit-link-button encore-focus-ring"
              disabled={props.disabled}
              onClick={() => props.onLead(softHint.slot)}
            >
              Lead with {softHint.species}
            </button>
          </p>
        ) : null}
        {sameLead && sameLead.slot !== props.lead ? (
          <p className="summit-rule-lead-hint summit-rule-lead-hint--same" role="note">
            Last win on this challenge led with {sameLead.species}.{' '}
            <button
              type="button"
              className="summit-link-button encore-focus-ring"
              disabled={props.disabled}
              onClick={() => props.onLead(sameLead.slot)}
            >
              Use same lead
            </button>
          </p>
        ) : null}
        {props.team.length > 1 ? (
          <div className="summit-lead-compare" role="group" aria-label="Compare two party members">
            <p className="summit-lead-compare__title">Compare</p>
            <div className="summit-lead-compare__picks">
              <label>
                Left{' '}
                <select
                  className="encore-focus-ring"
                  value={compareA}
                  onChange={(e) => setCompareA(Number(e.target.value))}
                >
                  {props.team.map((set, slot) => (
                    <option key={set.id} value={slot}>
                      {set.name ?? set.species}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Right{' '}
                <select
                  className="encore-focus-ring"
                  value={compareB}
                  onChange={(e) => setCompareB(Number(e.target.value))}
                >
                  {props.team.map((set, slot) => (
                    <option key={set.id} value={slot}>
                      {set.name ?? set.species}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="summit-lead-compare__grid">
              {[compareA, compareB].map((slot) => {
                const set = props.team[slot];
                if (!set) return null;
                return (
                  <div key={`${set.id}-${slot}`} className="summit-lead-compare__card">
                    <strong>{set.name ?? set.species}</strong>
                    <span>{set.types.join(' / ')}</span>
                    <span>
                      Spe {set.stats.spe} · HP {set.stats.hp}
                    </span>
                    <span>{set.moves.map((move) => move.name).join(', ')}</span>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}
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
        <div className="summit-prebattle__start">
          <button
            type="button"
            className={`summit-button encore-focus-ring${enginePrefetch === 'ready' ? ' summit-button--ready' : ''}`}
            disabled={startDisabled}
            aria-busy={enginePrefetch === 'loading'}
            aria-describedby={
              enginePrefetch === 'ready' ? 'summit-prebattle-engine-ready' : undefined
            }
            onPointerEnter={prefetchSummitEngine}
            onFocus={prefetchSummitEngine}
            onClick={props.onStart}
          >
            {enginePrefetch === 'loading' ? 'Loading engine…' : 'Start battle'}
          </button>
          {enginePrefetch === 'ready' ? (
            <span
              className="summit-prebattle__engine-ready"
              id="summit-prebattle-engine-ready"
              role="status"
            >
              Ready
            </span>
          ) : null}
        </div>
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
      <details
        className="summit-collapse"
        open={foePreviewOpen}
        onToggle={(e) => onFoePreviewToggle((e.currentTarget as HTMLDetailsElement).open)}
      >
        <summary className="encore-focus-ring">{props.trainer.name}&apos;s team</summary>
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
      </details>
    </div>
  );
}
