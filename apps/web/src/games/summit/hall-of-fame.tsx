import type { HallOfFameEntry } from '@encore/game-summit';
import { latestChallenge, summitChallengeIds } from '@encore/game-summit/challenges';
import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { LuCrown, LuTrophy } from 'react-icons/lu';
import { Link } from 'react-router-dom';
import { listAllPlayStates } from '../../lib/play-state-db.js';
import {
  entryTeam,
  hallOfFameFromPlayStates,
  hallOfFameStats,
  loadHallOfFame,
  mergeHallOfFame,
  trophyTier,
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

function trainerSprite(sprite: string) {
  return `/summit/sprites/trainers/${sprite}.png`;
}

function TrophyCard({ entry, index }: { entry: HallOfFameEntry; index: number }) {
  const { slots } = useSkin();
  const team = entryTeam(entry);
  const info = latestChallenge(entry.challengeId);
  const tier = trophyTier(entry.score);
  const flawless = entry.left === entry.teamSetIds.length;
  return (
    <li
      className={`summit-trophy summit-trophy--${tier}`}
      style={
        {
          '--summit-trophy-tint': info?.tint ?? '#fde2e1',
          animationDelay: `${Math.min(index, 8) * 70}ms`,
        } as CSSProperties
      }
    >
      <div className="summit-trophy__frame">
        <header className="summit-trophy__head">
          <div>
            <p className="summit-trophy__challenge">{info?.name ?? entry.challengeId}</p>
            <h2 className="summit-trophy__day">{label(entry)}</h2>
          </div>
          <div
            className="summit-trophy__medal"
            role="img"
            aria-label={`Battle Score ${entry.score}, ${tier}`}
          >
            <span className="summit-trophy__medal-score">{entry.score}</span>
            <span className="summit-trophy__medal-tier">{tier}</span>
          </div>
        </header>
        {team ? (
          <div className="summit-trophy__stage">
            <ul className="summit-trophy__team" aria-label="Team, lead first">
              {team.map((mon, i) => (
                <li key={i} className={mon.lead ? 'summit-trophy__lead' : undefined}>
                  {mon.lead ? (
                    <LuCrown className="summit-trophy__crown" aria-hidden="true" />
                  ) : null}
                  <slots.Sprite species={mon.species} decorative />
                  <span className="summit-trophy__name">
                    {mon.species}
                    {mon.lead ? <span className="summit-visually-hidden"> (lead)</span> : null}
                  </span>
                </li>
              ))}
            </ul>
            <div className="summit-trophy__pedestal" aria-hidden="true" />
          </div>
        ) : (
          <p>This team used content that is no longer available.</p>
        )}
        <footer className="summit-trophy__foot">
          <span className="summit-trophy__stat">
            <strong>{entry.turns}</strong> turns
          </span>
          <span className="summit-trophy__stat">
            <strong>{entry.left}</strong> left
          </span>
          {flawless ? <span className="summit-trophy__flag">Flawless</span> : null}
          {info?.trainer.sprite ? (
            <span className="summit-trophy__beaten">
              <img src={trainerSprite(info.trainer.sprite)} alt="" width={40} height={40} />
              beat {info.trainer.name}
            </span>
          ) : null}
        </footer>
      </div>
    </li>
  );
}

function HallOfFameInner({ game }: { game: string }) {
  const [entries, setEntries] = useState<HallOfFameEntry[] | null>(null);
  const [filter, setFilter] = useState<string>('all');
  const [sort, setSort] = useState<'newest' | 'best'>('newest');

  useEffect(() => {
    let cancelled = false;
    const local = loadHallOfFame();
    void listAllPlayStates()
      .then((rows) => hallOfFameFromPlayStates(rows, summitChallengeIds()))
      .catch(() => [])
      .then((history) => {
        if (!cancelled) setEntries(mergeHallOfFame(local, history));
      });
    return () => {
      cancelled = true;
    };
  }, [game]);

  const challengeIds = useMemo(
    () => [...new Set((entries ?? []).map((e) => e.challengeId))],
    [entries],
  );
  const shown = useMemo(() => {
    const list = (entries ?? []).filter((e) => filter === 'all' || e.challengeId === filter);
    return sort === 'best' ? [...list].sort((a, b) => b.score - a.score) : list;
  }, [entries, filter, sort]);
  const stats = hallOfFameStats(entries ?? []);

  return (
    <main className="summit summit-hof">
      <header className="summit-hof__hero">
        <div className="summit-hof__glow" aria-hidden="true" />
        <p className="summit-hof__eyebrow">
          <LuTrophy aria-hidden="true" /> Summit
        </p>
        <h1 className="summit-hof__title">Hall of Fame</h1>
        <p className="summit-hof__lede">
          Every team that reached the top, on this device or your account.
        </p>
        {entries && entries.length ? (
          <dl className="summit-hof__stats">
            <div>
              <dt>Wins</dt>
              <dd>{stats.wins}</dd>
            </div>
            <div>
              <dt>Best score</dt>
              <dd>{stats.bestScore}</dd>
            </div>
            <div>
              <dt>Fastest</dt>
              <dd>{stats.fastestTurns ?? '-'} turns</dd>
            </div>
            <div>
              <dt>Flawless</dt>
              <dd>{stats.flawless}</dd>
            </div>
          </dl>
        ) : null}
        <Link to={`/${game}`} className="summit-button summit-button--quiet encore-focus-ring">
          Back to today
        </Link>
      </header>
      {entries === null ? (
        <p role="status">Loading…</p>
      ) : entries.length === 0 ? (
        <div className="summit-hof__empty">
          <LuTrophy aria-hidden="true" />
          <p>Win a battle and your team will be honoured here.</p>
        </div>
      ) : (
        <>
          <div className="summit-hof__controls">
            <div className="summit-hof__filters" role="group" aria-label="Show">
              {['all', ...challengeIds].map((id) => (
                <button
                  key={id}
                  type="button"
                  className="summit-hof__filter encore-focus-ring"
                  aria-pressed={filter === id}
                  onClick={() => setFilter(id)}
                >
                  {id === 'all' ? 'All wins' : (latestChallenge(id)?.name ?? id)}
                </button>
              ))}
            </div>
            <label className="summit-hof__sort">
              Sort{' '}
              <select
                className="encore-focus-ring"
                value={sort}
                onChange={(e) => setSort(e.target.value as 'newest' | 'best')}
              >
                <option value="newest">Newest</option>
                <option value="best">Best score</option>
              </select>
            </label>
          </div>
          <ol className="summit-hof__list">
            {shown.map((entry, index) => (
              <TrophyCard key={entry.id} entry={entry} index={index} />
            ))}
          </ol>
        </>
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
