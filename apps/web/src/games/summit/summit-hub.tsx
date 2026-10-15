import type { CSSProperties } from 'react';
import type { FrozenLocation, FrozenTrainer, SummitPlayState } from '@encore/game-summit';
import { challengesOnDay, latestChallenge } from '@encore/game-summit/challenges';
import { listAllPlayStates, utcTodayIso } from '../../lib/play-state-db.js';
import { BadgeCase } from './badge-case.js';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { prefetchSummitEngine, supportsBattleEngine } from './engine.js';
import { prefetchSummitEngineWhenIdle } from './prefetch-engine.js';
import { useSkin } from './slots/registry.js';
import { SummitCredits } from './summit-credits.js';
import { formatCountdown, nextUtcMidnight } from './summit-helpers.js';
import { useSummitPrefs } from '../../lib/game-prefs.js';
import { getProgressEpoch, subscribeProgressEpoch } from '../../lib/progress-sync.js';
import {
  sortTodayDashboardEntries,
  summitLeadHasProgress,
  summitTodayMark,
  todayDashboardStatus,
  TODAY_DASHBOARD_LABEL,
  type TodayDashboardStatus,
} from './archive-marks.js';
import { RuleCardList, RulesetGlance } from './rule-card.js';
import { rulesetGlanceTags } from './rule-cards.js';

export interface SummitHubProps {
  gameId: string;
  date: string | null;
  trainer: FrozenTrainer;
  location: FrozenLocation;
  playState: SummitPlayState;
  onEnter: () => void;
  howTo: readonly string[];
  /** Label for the lead-phase button (draft days say "offer"). */
  enterLabel?: string;
  /** Gauntlets: every opponent in order (the trainer above is the champion). */
  lineup?: readonly FrozenTrainer[];
}

function statusLabel(state: SummitPlayState): string {
  const cleared = state.cleared?.length ?? 0;
  if (state.gauntlet && cleared > 0 && state.phase !== 'over') {
    return `Battle ${cleared + 1} of ${state.gauntlet.battles}`;
  }
  if (state.phase === 'lead' && summitLeadHasProgress(state)) return 'In progress';
  if (state.phase === 'lead') return 'Not started';
  if (state.phase === 'battle') return 'In progress';
  if (state.outcome === 'won') return 'Won';
  if (state.outcome === 'void') return 'Voided';
  return state.outcome === 'draw' ? 'Draw' : 'Lost';
}

function hubPrimaryLabel(state: SummitPlayState, enterLabel?: string): string {
  if (summitLeadHasProgress(state) || state.phase !== 'lead') return 'Continue';
  return enterLabel ?? 'See today’s six';
}

function dashboardStatusForChallenge(
  gameId: string,
  rows: ReadonlyArray<{ key: string; value: unknown }>,
  today: string,
  tier: 'easy' | 'medium' | 'hard',
  currentId: string,
  currentState: SummitPlayState,
): TodayDashboardStatus {
  if (gameId === currentId && summitLeadHasProgress(currentState)) return 'in-progress';
  return todayDashboardStatus(summitTodayMark(gameId, rows, today, tier));
}

export function SummitHub(props: SummitHubProps) {
  const { slots } = useSkin();
  const { trainer, location, playState, gameId } = props;
  const { prefs } = useSummitPrefs();
  const today = utcTodayIso();
  const liveToday = challengesOnDay(today);
  const [playRows, setPlayRows] = useState<ReadonlyArray<{ key: string; value: unknown }>>([]);
  const [epoch, setEpoch] = useState(getProgressEpoch);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => subscribeProgressEpoch(() => setEpoch(getProgressEpoch())), []);
  useEffect(() => {
    let cancelled = false;
    listAllPlayStates()
      .then((rows) => {
        if (!cancelled) setPlayRows(rows);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [epoch]);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const dashboard = useMemo(
    () =>
      sortTodayDashboardEntries(
        liveToday.map((c) => ({
          id: c.id,
          name: c.name,
          blurb: c.blurb,
          tint: c.tint,
          glance: rulesetGlanceTags(c),
          status: dashboardStatusForChallenge(c.id, playRows, today, prefs.tier, gameId, playState),
        })),
      ),
    [liveToday, playRows, today, prefs.tier, gameId, playState],
  );
  const currentChallenge = latestChallenge(gameId);

  const next = nextUtcMidnight(now);
  const localTime = next.at.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  const canRun = supportsBattleEngine();
  const tierLabel =
    prefs.tier === 'easy' ? 'Easy' : prefs.tier === 'hard' ? 'Hard' : 'Medium';
  useEffect(() => {
    if (canRun) prefetchSummitEngineWhenIdle();
  }, [canRun]);

  return (
    <div className="summit-hub">
      {liveToday.length > 0 ? (
        <section className="summit-hub__dashboard" aria-labelledby="summit-hub-dashboard-title">
          <h2 className="summit-hub__dashboard-title" id="summit-hub-dashboard-title">
            Live today
          </h2>
          <p className="summit-hub__dashboard-lede">
            Every challenge running today at {tierLabel} difficulty. Change tier in Settings or with
            the picker above the battle.
          </p>
          <ul className="summit-hub__challenges">
            {dashboard.map((c) => (
              <li key={c.id}>
                <Link
                  className={`summit-hub__challenge encore-focus-ring${
                    c.id === gameId ? ' summit-hub__challenge--current' : ''
                  }`}
                  to={`/${c.id}`}
                  style={
                    c.tint
                      ? ({ '--summit-hub-tint': c.tint } as CSSProperties)
                      : undefined
                  }
                  aria-current={c.id === gameId ? 'page' : undefined}
                >
                  <span className="summit-hub__challenge-head">
                    <strong>{c.name}</strong>
                    <span
                      className={`summit-hub__challenge-status summit-hub__challenge-status--${c.status}`}
                    >
                      {TODAY_DASHBOARD_LABEL[c.status]}
                    </span>
                  </span>
                  {c.glance.length > 0 ? (
                    <ul className="summit-rule-glance summit-rule-glance--compact" aria-label="Rules">
                      {c.glance.map((tag) => (
                        <li key={tag} className="summit-rule-chip">
                          {tag}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  <span>{c.blurb}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <section
        className="summit-hub__card"
        aria-labelledby="summit-hub-title"
        style={{ '--summit-hub-tint': latestChallenge(gameId)?.tint ?? undefined } as CSSProperties}
      >
        <p className="summit-hub__eyebrow">Today{props.date ? `, ${props.date}` : ''}</p>
        <h2 className="summit-hub__title" id="summit-hub-title">
          {trainer.name} at {location.name}
        </h2>
        <slots.TrainerCard
          name={trainer.name}
          spriteId={trainer.sprite}
          location={location.name}
          line={trainer.lines.intro}
        />
        <p className="summit-hub__blurb">{location.blurb}</p>
        {currentChallenge ? <RulesetGlance challenge={currentChallenge} /> : null}
        {currentChallenge ? <RuleCardList challenge={currentChallenge} /> : null}
        {props.lineup ? (
          <ol className="summit-hub__lineup" aria-label="Battles in order">
            {props.lineup.map((opponent, i) => (
              <li key={opponent.id}>
                <span className="summit-hub__lineup-step">{i + 1}</span>
                {opponent.name}
                {i === props.lineup!.length - 1 ? ' (Champion)' : ''}
              </li>
            ))}
          </ol>
        ) : null}
        <p className="summit-hub__status" role="status">
          {statusLabel(playState)}
        </p>
        {canRun ? (
          <button
            type="button"
            className="summit-button encore-focus-ring"
            onPointerEnter={prefetchSummitEngine}
            onFocus={prefetchSummitEngine}
            onClick={props.onEnter}
          >
            {hubPrimaryLabel(playState, props.enterLabel)}
          </button>
        ) : (
          <p className="summit-hub__unsupported" role="alert">
            This browser can&apos;t run the battle engine. Try a recent version of Chrome, Edge,
            Firefox or Safari.
          </p>
        )}
        <p className="summit-hub__countdown">
          Next battle in {formatCountdown(next.ms)} (at {localTime} your time).
        </p>
      </section>
      <nav className="summit-hub__links" aria-label="Summit">
        <Link className="summit-button summit-button--quiet encore-focus-ring" to="/summit/battles">
          Battle catalogue
        </Link>
        <Link
          className="summit-button summit-button--quiet encore-focus-ring"
          to={`/${gameId}/leaderboard`}
        >
          Leaderboard
        </Link>
        <Link
          className="summit-button summit-button--quiet encore-focus-ring"
          to={`/${gameId}/archive`}
        >
          Archive
        </Link>
        <Link
          className="summit-button summit-button--quiet encore-focus-ring"
          to={`/${gameId}/practice`}
        >
          Practice
        </Link>
        <Link
          className="summit-button summit-button--quiet encore-focus-ring"
          to={`/${gameId}/hall-of-fame`}
        >
          Hall of Fame
        </Link>
        <Link
          className="summit-button summit-button--quiet encore-focus-ring"
          to={`/${gameId}/dex`}
        >
          Dex
        </Link>
        <Link
          className="summit-button summit-button--quiet encore-focus-ring"
          to={`/${gameId}/sandbox`}
        >
          Free battle
        </Link>
      </nav>
      <BadgeCase />
      <details className="summit-hub__howto">
        <summary className="encore-focus-ring">How to play</summary>
        <ol>
          {props.howTo.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </details>
      <details className="summit-hub__howto">
        <summary className="encore-focus-ring">About Summit</summary>
        <SummitCredits headingLevel={3} />
      </details>
    </div>
  );
}
