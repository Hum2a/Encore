import type { CSSProperties } from 'react';
import type { FrozenLocation, FrozenTrainer, SummitPlayState } from '@encore/game-summit';
import { challengesOnDay, latestChallenge } from '@encore/game-summit/challenges';
import { utcTodayIso } from '../../lib/play-state-db.js';
import { BadgeCase } from './badge-case.js';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { prefetchSummitEngine, supportsBattleEngine } from './engine.js';
import { useSkin } from './slots/registry.js';
import { SummitCredits } from './summit-credits.js';
import { formatCountdown, nextUtcMidnight } from './summit-helpers.js';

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
  if (state.phase === 'lead') return 'Not started';
  if (state.phase === 'battle') return 'In progress';
  if (state.outcome === 'won') return 'Won';
  if (state.outcome === 'void') return 'Voided';
  return state.outcome === 'draw' ? 'Draw' : 'Lost';
}

export function SummitHub(props: SummitHubProps) {
  const { slots } = useSkin();
  const { trainer, location, playState, gameId } = props;
  const others = challengesOnDay(utcTodayIso()).filter((c) => c.id !== gameId);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(timer);
  }, []);
  const next = nextUtcMidnight(now);
  const localTime = next.at.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  const canRun = supportsBattleEngine();

  return (
    <div className="summit-hub">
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
            {playState.phase === 'lead' ? (props.enterLabel ?? 'See today’s six') : 'Continue'}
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
      {others.length ? (
        <details className="summit-hub__others summit-collapse" open>
          <summary className="encore-focus-ring">Also on today</summary>
          <ul className="summit-hub__challenges">
            {others.map((c) => (
              <li key={c.id}>
                <Link className="summit-hub__challenge encore-focus-ring" to={`/${c.id}`}>
                  <strong>{c.name}</strong>
                  <span>{c.blurb}</span>
                </Link>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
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
