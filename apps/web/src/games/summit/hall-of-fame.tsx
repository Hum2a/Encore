import type { HallOfFameEntry } from '@encore/game-summit';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listAllPlayStates } from '../../lib/play-state-db.js';
import {
  entryTeam,
  hallOfFameFromPlayStates,
  loadHallOfFame,
  mergeHallOfFame,
} from './hall-of-fame-store.js';
import { SummitSkinProvider } from './slots/index.js';
import { useSkin } from './slots/registry.js';

function label(entry: HallOfFameEntry): string {
  if (entry.mode === 'practice') return 'Practice';
  return entry.mode === 'archive' ? `${entry.day} (archive)` : (entry.day ?? 'Daily');
}

/**
 * The win moment on the result sheet: the six take a bow, lead first. Static
 * under prefers-reduced-motion or with battle animations off.
 */
export function HallOfFameParade({
  team,
  animate,
}: {
  team: Array<{ species: string; lead: boolean }>;
  animate: boolean;
}) {
  const { slots } = useSkin();
  return (
    <div
      className={`summit-hof-parade${animate ? ' summit-hof-parade--animate' : ''}`}
      aria-label="Entered the Hall of Fame"
      role="img"
    >
      {team.map((mon, i) => (
        <span key={i} style={{ animationDelay: `${i * 90}ms` }} className="summit-hof-parade__mon">
          <slots.Sprite species={mon.species} decorative eager />
        </span>
      ))}
    </div>
  );
}

function HallOfFameInner({ game }: { game: string }) {
  const { slots } = useSkin();
  const [entries, setEntries] = useState<HallOfFameEntry[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    const local = loadHallOfFame();
    void listAllPlayStates()
      .then((rows) => hallOfFameFromPlayStates(rows, game))
      .catch(() => [])
      .then((history) => {
        if (!cancelled) setEntries(mergeHallOfFame(local, history));
      });
    return () => {
      cancelled = true;
    };
  }, [game]);

  return (
    <main className="summit summit-hof">
      <header className="summit-hof__header">
        <h1 className="summit-hof__title">Hall of Fame</h1>
        <p className="summit-hof__lede">
          Every team that beat the summit on this device or your account.
        </p>
        <Link to={`/${game}`} className="summit-button summit-button--quiet encore-focus-ring">
          Back to today
        </Link>
      </header>
      {entries === null ? (
        <p role="status">Loading…</p>
      ) : entries.length === 0 ? (
        <p className="summit-hof__empty">Win a battle and your team will be honoured here.</p>
      ) : (
        <ol className="summit-hof__list">
          {entries.map((entry) => {
            const team = entryTeam(entry);
            return (
              <li key={entry.id} className="summit-hof__entry">
                <h2 className="summit-hof__day">{label(entry)}</h2>
                {team ? (
                  <ul className="summit-hof__team" aria-label="Team, lead first">
                    {team.map((mon, i) => (
                      <li key={i} className={mon.lead ? 'summit-hof__lead' : undefined}>
                        <slots.Sprite species={mon.species} decorative />
                        <span>
                          {mon.species}
                          {mon.lead ? ' (lead)' : ''}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>This team used content that is no longer available.</p>
                )}
                <p className="summit-hof__stats">
                  Battle Score {entry.score}, {entry.turns} turns, {entry.left} left
                </p>
              </li>
            );
          })}
        </ol>
      )}
    </main>
  );
}

/** `/summit/hall-of-fame`: personal gallery of winning teams (local + synced history). */
export function SummitHallOfFame({ game }: { game: string }) {
  return (
    <SummitSkinProvider>
      <HallOfFameInner game={game} />
    </SummitSkinProvider>
  );
}
