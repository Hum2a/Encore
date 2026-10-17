import { Link } from 'react-router-dom';
import type { CSSProperties, ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { summitChallengeIds } from '@encore/game-summit/challenges';
import { SERIES_LABEL, type PlayerCatalogEntry } from '../games/registry.js';
import {
  FALLBACK_TINTS,
  MODIFIER_LABEL,
  cardTint,
  monSprite,
  orderBattleCards,
  trainerSprite,
} from '../lib/battle-cards.js';
import { enterDelay } from '../lib/enter-delay.js';
import { useSummitPrefs } from '../lib/game-prefs.js';
import { listAllPlayStates } from '../lib/play-state-db.js';
import { useProgressEpoch } from '../lib/use-progress-epoch.js';
import {
  ARCHIVE_MARK_SHORT,
  summitTodayMark,
  type DayMark,
} from '../games/summit/archive-marks.js';

function useSummitTodayMarks(today: string): Map<string, DayMark> {
  const { prefs } = useSummitPrefs();
  const progressEpoch = useProgressEpoch();
  const [marks, setMarks] = useState<Map<string, DayMark>>(() => new Map());

  useEffect(() => {
    let cancelled = false;
    listAllPlayStates()
      .then((rows) => {
        if (cancelled) return;
        const next = new Map<string, DayMark>();
        for (const id of summitChallengeIds()) {
          const mark = summitTodayMark(id, rows, today, prefs.tier);
          if (mark) next.set(id, mark);
        }
        setMarks(next);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [today, prefs.tier, progressEpoch]);

  return marks;
}

/**
 * Pokémon tab cards: one per Summit challenge, colour coded with its pastel
 * tint, with the trainer's sprite, three of their team, the series chip,
 * any modifiers and when it next runs.
 */
export function SummitBattleCards({
  entries,
  today,
  unlocked,
  actions,
  locked,
  browseLink = true,
}: {
  entries: readonly PlayerCatalogEntry[];
  today: string;
  browseLink?: boolean;
  unlocked: (entry: PlayerCatalogEntry) => boolean;
  actions: (entry: PlayerCatalogEntry) => ReactNode;
  locked: (entry: PlayerCatalogEntry) => ReactNode;
}) {
  const todayMarks = useSummitTodayMarks(today);

  return (
    <>
      {browseLink ? (
        <Link className="home-battle-browse encore-focus-ring" to="/summit/battles">
          Browse the battle catalogue
          <span aria-hidden="true">→</span>
        </Link>
      ) : null}
      <ul className="home-battle-grid">
        {orderBattleCards(entries, today).map(({ entry, info, next }, index) => {
          const open = unlocked(entry);
          const onToday = next === today;
          const mark = onToday ? todayMarks.get(entry.id) : undefined;
          return (
            <li
              key={entry.id}
              className={`home-battle-card encore-enter--fast${open ? '' : ' home-battle-card--soon'}`}
              style={
                {
                  ...enterDelay(index),
                  '--home-battle-tint': info ? cardTint(info) : FALLBACK_TINTS[0],
                } as CSSProperties
              }
              aria-label={open ? undefined : `${entry.displayName}, Beta`}
            >
              {!open ? locked(entry) : null}
              <div className="home-battle-card__top">
                <div className="home-battle-card__titles">
                  <span className="home-battle-card__chip">
                    {SERIES_LABEL[info?.series ?? ''] ?? entry.genre}
                  </span>
                  <h3 className="home-battle-card__name">{entry.displayName}</h3>
                  {info ? (
                    <p className="home-battle-card__where">
                      {info.trainer.name} at {info.location.name}
                    </p>
                  ) : null}
                </div>
                <div className="home-battle-card__aside">
                  {mark ? (
                    <span
                      className={`home-battle-card__today-mark home-battle-card__today-mark--${mark.status}`}
                      aria-label={
                        mark.status === 'unfinished'
                          ? 'In progress today'
                          : `${mark.status} today`
                      }
                    >
                      {ARCHIVE_MARK_SHORT[mark.status]}
                    </span>
                  ) : null}
                  {info?.trainer.sprite ? (
                    <img
                      className="home-battle-card__trainer"
                      src={trainerSprite(info.trainer.sprite)}
                      alt=""
                      width={64}
                      height={64}
                      loading="lazy"
                      decoding="async"
                    />
                  ) : null}
                </div>
              </div>
              <p className="home-battle-card__blurb">{entry.blurb}</p>
              <div className="home-battle-card__meta">
                {info?.trainer.team.length ? (
                  <span className="home-battle-card__team" aria-hidden="true">
                    {info.trainer.team.slice(0, 3).map((id) => (
                      <img
                        key={id}
                        src={monSprite(id)}
                        alt=""
                        width={40}
                        height={40}
                        loading="lazy"
                        decoding="async"
                      />
                    ))}
                  </span>
                ) : null}
                <span className="home-battle-card__chips">
                  {(info?.modifiers ?? []).map((m) => (
                    <span key={m} className="home-battle-card__mod">
                      {MODIFIER_LABEL[m] ?? m}
                    </span>
                  ))}
                  <span
                    className={`home-battle-card__when${onToday ? ' home-battle-card__when--today' : ''}`}
                  >
                    {onToday ? 'On today' : next ? `Back ${next}` : 'Not scheduled'}
                  </span>
                </span>
              </div>
              {open ? actions(entry) : null}
            </li>
          );
        })}
      </ul>
    </>
  );
}
