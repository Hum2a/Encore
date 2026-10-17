import type { CSSProperties, ReactNode } from 'react';
import { ATLAS_CONTINENT_GAMES, answerPoolForScope } from '@encore/game-atlas';
import type { PlayerCatalogEntry } from '../games/registry.js';
import { enterDelay } from '../lib/enter-delay.js';

type DayMark = 'clear' | 'loss' | 'open' | 'progress';

function ContinentMark({ scope }: { scope: string }) {
  const common = {
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2.2,
    strokeLinejoin: 'round' as const,
    strokeLinecap: 'round' as const,
  };
  return (
    <svg className="home-geo-card__mark" viewBox="0 0 72 56" aria-hidden="true">
      {scope === 'europe' ? (
        <path
          d="M14 34c6-14 16-20 28-16 8 3 14 2 18-4 2 10-2 18-10 22-8 4-16 2-22 6-6 3-12 2-14-8z"
          {...common}
        />
      ) : null}
      {scope === 'africa' ? (
        <path
          d="M28 8c10 2 16 8 16 16 0 8-2 14-6 20-4 6-8 8-10 4-4-8-10-10-14-16-3-6 0-18 6-22 2-2 6-3 8-2z"
          {...common}
        />
      ) : null}
      {scope === 'asia' ? (
        <path
          d="M8 30c8-12 18-16 30-12 10 3 16 1 22-6 4 8 6 16 2 22-6 8-16 10-26 8-12-2-20 2-28 0-4-1-6-6 0-12z"
          {...common}
        />
      ) : null}
      {scope === 'north-america' ? (
        <path
          d="M22 10c8-4 16 0 18 8 4 2 10 2 14 8 2 8-4 12-8 10-2 6-8 10-14 8-8-2-10-8-14-8-6 0-10-6-8-12 2-6 6-12 12-14z"
          {...common}
        />
      ) : null}
      {scope === 'south-america' ? (
        <path
          d="M30 8c8 2 12 8 10 16-2 8 0 14-4 20-3 4-7 4-8 0-2-8-8-12-8-20 0-8 4-16 10-16z"
          {...common}
        />
      ) : null}
      {scope === 'oceania' ? (
        <>
          <ellipse cx="24" cy="30" rx="12" ry="8" {...common} />
          <circle cx="46" cy="22" r="5" {...common} />
          <circle cx="52" cy="36" r="3.5" {...common} />
        </>
      ) : null}
    </svg>
  );
}

function DayDot({ mark }: { mark: DayMark }) {
  return (
    <i
      className={`shell-day-mark shell-day-mark--${mark === 'progress' ? 'open' : mark}`}
      aria-hidden="true"
    />
  );
}

/**
 * Geography tab: Atlas across the top, then one card per continent.
 */
export function GeographyHome({
  entries,
  unlocked,
  marks,
  actions,
}: {
  entries: readonly PlayerCatalogEntry[];
  unlocked: (entry: PlayerCatalogEntry) => boolean;
  marks: Record<string, DayMark>;
  actions: (entry: PlayerCatalogEntry) => ReactNode;
}) {
  const atlas = entries.find((entry) => entry.id === 'atlas');
  const continents = ATLAS_CONTINENT_GAMES.map((game) =>
    entries.find((entry) => entry.id === game.id),
  ).filter((entry): entry is PlayerCatalogEntry => Boolean(entry));

  return (
    <div className="home-geo">
      {atlas ? (
        <article className="home-geo-world encore-enter--fast">
          <div className="home-geo-world__copy">
            <p className="home-geo-world__kicker">World</p>
            <h3 className="home-geo-world__name">
              <DayDot mark={marks[atlas.id] ?? 'open'} />
              {atlas.displayName}
            </h3>
            <p className="home-geo-world__blurb">{atlas.blurb}</p>
          </div>
          {unlocked(atlas) ? actions(atlas) : null}
        </article>
      ) : null}
      <ul className="home-geo-grid">
        {continents.map((entry, index) => {
          const game = ATLAS_CONTINENT_GAMES.find((item) => item.id === entry.id);
          const open = unlocked(entry);
          const count = game ? answerPoolForScope(game.scope).length : 0;
          return (
            <li
              key={entry.id}
              className={`home-geo-card home-geo-card--${game?.scope ?? 'europe'} encore-enter--fast${open ? '' : ' home-geo-card--soon'}`}
              style={enterDelay(index) as CSSProperties}
            >
              <div className="home-geo-card__top">
                <ContinentMark scope={game?.scope ?? ''} />
                <div>
                  <h3 className="home-geo-card__name">
                    <DayDot mark={marks[entry.id] ?? 'open'} />
                    {entry.displayName}
                  </h3>
                  <p className="home-geo-card__count">{count} countries</p>
                </div>
              </div>
              <p className="home-geo-card__blurb">{entry.blurb}</p>
              {open ? actions(entry) : <span className="home-geo-card__ribbon">Soon</span>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
