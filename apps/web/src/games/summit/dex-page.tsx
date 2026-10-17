import {
  dexCatalog,
  summitDex,
  toJournal,
  validateJournalShape,
  type DexSpecies,
  type SummitPlayState,
} from '@encore/game-summit';
import { latestChallenge, summitChallengeIds } from '@encore/game-summit/challenges';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { listAllPlayStates } from '../../lib/play-state-db.js';
import {
  getLastProgressSyncAt,
  getProgressEpoch,
  isSignedInForProgress,
  subscribeProgressEpoch,
} from '../../lib/progress-sync.js';
import { dexSyncStatusCopy } from './dex-sync-copy.js';
import { compareDexRows, type DexSort } from './qol-wave.js';
import { SummitSkinProvider } from './slots/index.js';
import { Sprite } from './slots/sprite.js';
import { useSkin } from './slots/registry.js';

type Filter = 'all' | 'used' | 'unused' | 'never-won';
type Sort = DexSort;

/** Finished Summit attempts in the play-state store (daily, archive and practice saves). */
function finishedAttempts(
  rows: ReadonlyArray<{ key: string; value: unknown }>,
): Array<{ gameId: string; state: SummitPlayState }> {
  const ids = summitChallengeIds();
  const out: Array<{ gameId: string; state: SummitPlayState }> = [];
  for (const { key, value } of rows) {
    const gameId = ids.find((id) => key.startsWith(`${id}:`));
    if (!gameId) continue;
    const state = (value as { playState?: SummitPlayState } | null)?.playState;
    if (!state || state.phase !== 'over' || !Array.isArray(state.turns)) continue;
    try {
      if (validateJournalShape(toJournal(state)).ok) out.push({ gameId, state });
    } catch {
      // Unknown content version: leave it out.
    }
  }
  return out;
}

const percent = (n: number, of: number) => (of ? `${Math.round((n * 100) / of)}%` : '-');

function SpeciesPanel({
  row,
  onClose,
}: {
  row: {
    species: string;
    types: string[];
    rulesets: string[];
    stats: DexSpecies | null;
  } | null;
  onClose: () => void;
}) {
  if (!row) return null;
  return (
    <div className="encore-sheet-backdrop summit-sheet-backdrop">
      <div
        className="encore-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="summit-dex-species"
      >
        <div className="encore-sheet__header">
          <h2 className="encore-sheet__title" id="summit-dex-species">
            {row.species}
          </h2>
          <p className="encore-sheet__lede">{row.types.join(' / ')}</p>
        </div>
        <dl className="summit-dex__numbers">
          <div>
            <dt>Used</dt>
            <dd>{row.stats?.used ?? 0}</dd>
          </div>
          <div>
            <dt>Wins</dt>
            <dd>{row.stats?.won ?? 0}</dd>
          </div>
        </dl>
        <button type="button" className="summit-button encore-focus-ring" onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  );
}

function matchesFilter(filter: Filter, stats: DexSpecies | null): boolean {
  if (filter === 'all') return true;
  if (filter === 'used') return Boolean(stats);
  if (filter === 'unused') return !stats;
  return Boolean(stats && stats.used > 0 && stats.won === 0);
}

function DexInner({ game }: { game: string }) {
  const { skin } = useSkin();
  const [attempts, setAttempts] = useState<Array<{
    gameId: string;
    state: SummitPlayState;
  }> | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState<Sort>('used');
  const [speciesId, setSpeciesId] = useState<string | null>(null);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(() => getLastProgressSyncAt());
  const [syncEpoch, setSyncEpoch] = useState(getProgressEpoch);

  useEffect(() => {
    let cancelled = false;
    void listAllPlayStates()
      .then(finishedAttempts)
      .catch(() => [])
      .then((list) => {
        if (!cancelled) setAttempts(list);
      });
    return () => {
      cancelled = true;
    };
  }, [syncEpoch]);

  useEffect(() => {
    let cancelled = false;
    void isSignedInForProgress().then((ok) => {
      if (!cancelled) setSignedIn(ok);
    });
    return () => {
      cancelled = true;
    };
  }, [syncEpoch]);

  useEffect(() => subscribeProgressEpoch(() => setSyncEpoch(getProgressEpoch())), []);

  useEffect(() => {
    setLastSyncedAt(getLastProgressSyncAt());
  }, [syncEpoch]);

  const dex = useMemo(() => (attempts ? summitDex(attempts) : null), [attempts]);
  const catalog = useMemo(() => dexCatalog(), []);
  const rows = useMemo(() => {
    const seen = new Map((dex?.species ?? []).map((s) => [s.speciesId, s]));
    const all = catalog.map((entry) => ({ ...entry, stats: seen.get(entry.speciesId) ?? null }));
    const kept = all.filter((row) => matchesFilter(filter, row.stats));
    if (sort === 'never' || sort === 'type' || sort === 'generation' || sort === 'name') {
      return kept.sort((a, b) =>
        compareDexRows(
          sort,
          { species: a.species, types: a.types, rulesets: a.rulesets, used: a.stats?.used ?? 0 },
          { species: b.species, types: b.types, rulesets: b.rulesets, used: b.stats?.used ?? 0 },
        ),
      );
    }
    const key = (s: DexSpecies | null) =>
      !s ? -1 : sort === 'won' ? s.won : sort === 'mvp' ? s.mvp : s.used;
    return kept.sort((a, b) => key(b.stats) - key(a.stats) || a.species.localeCompare(b.species));
  }, [catalog, dex, filter, sort]);

  const used = dex?.species.length ?? 0;
  const topMvp = dex?.species.reduce<DexSpecies | null>(
    (best, s) => (s.mvp > 0 && (!best || s.mvp > best.mvp) ? s : best),
    null,
  );
  const syncCopy = signedIn === null ? null : dexSyncStatusCopy(signedIn, lastSyncedAt);

  return (
    <main className="summit-dex">
      <header className="summit-dex__header">
        <Link to={`/${game}`} className="summit-button summit-button--quiet encore-focus-ring">
          Back to Summit
        </Link>
        <h1 className="summit-dex__title">Your dex</h1>
        <p className="summit-dex__lede">
          Every Pokémon you have battled with: how often, how often it won, and how often it carried
          the team.
        </p>
        {syncCopy ? (
          <p className="summit-dex__sync" role="status">
            {syncCopy}
          </p>
        ) : null}
        <dl className="summit-dex__stats">
          <div>
            <dt>Battles</dt>
            <dd>{dex ? dex.battles : '…'}</dd>
          </div>
          <div>
            <dt>Win rate</dt>
            <dd>{dex ? percent(dex.wins, dex.battles) : '…'}</dd>
          </div>
          <div>
            <dt>Dex progress</dt>
            <dd>{dex ? percent(used, catalog.length) : '…'}</dd>
          </div>
          <div>
            <dt>Species used</dt>
            <dd>
              {used} / {catalog.length}
            </dd>
          </div>
          <div>
            <dt>Top MVP</dt>
            <dd>{topMvp ? topMvp.species : '-'}</dd>
          </div>
        </dl>
      </header>

      <div className="summit-dex__controls">
        <div className="summit-lb__scope" role="group" aria-label="Show">
          {(
            [
              ['all', 'All'],
              ['used', 'Used'],
              ['unused', 'Not yet'],
              ['never-won', 'Never won'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={filter === id}
              className={`summit-lb__tab encore-focus-ring${filter === id ? ' summit-lb__tab--active' : ''}`}
              onClick={() => setFilter(id)}
            >
              {label}
            </button>
          ))}
        </div>
        <label className="summit-dex__sort">
          Sort{' '}
          <select
            className="encore-focus-ring"
            value={sort}
            onChange={(e) => setSort(e.target.value as Sort)}
          >
            <option value="used">Most used</option>
            <option value="won">Most wins</option>
            <option value="mvp">Most MVPs</option>
            <option value="name">Name</option>
            <option value="never">Never used</option>
            <option value="type">Type</option>
            <option value="generation">Generation</option>
          </select>
        </label>
      </div>

      <ul className="summit-dex__grid">
        {rows.map(({ speciesId, species, types, stats }) => (
          <li
            key={speciesId}
            className={`summit-dex__card${stats ? '' : ' summit-dex__card--unseen'}`}
          >
            <button
              type="button"
              className="summit-dex__open encore-focus-ring"
              onClick={() => setSpeciesId(speciesId)}
            >
              Open {species}
            </button>
            <Sprite species={species} style={skin.spriteStyle} scale={1} decorative />
            <h2 className="summit-dex__name">{species}</h2>
            <p className="summit-dex__types">{types.join(' / ')}</p>
            {stats ? (
              <dl className="summit-dex__numbers">
                <div>
                  <dt>Used</dt>
                  <dd>{stats.used}</dd>
                </div>
                <div>
                  <dt>Won</dt>
                  <dd>{percent(stats.won, stats.used)}</dd>
                </div>
                <div>
                  <dt>MVP</dt>
                  <dd>{stats.mvp}</dd>
                </div>
                <div>
                  <dt>KOs</dt>
                  <dd>{stats.kos}</dd>
                </div>
                <div>
                  <dt>Led</dt>
                  <dd>
                    {stats.led}
                    {stats.led ? ` (${percent(stats.ledWon, stats.led)} won)` : ''}
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="summit-dex__unseen">Not battled with yet</p>
            )}
          </li>
        ))}
      </ul>

      {speciesId ? (
        <SpeciesPanel
          row={rows.find((row) => row.speciesId === speciesId) ?? null}
          onClose={() => setSpeciesId(null)}
        />
      ) : null}
      {dex && dex.byChallenge.length ? (
        <section className="summit-dex__challenges" aria-labelledby="summit-dex-challenges">
          <h2 id="summit-dex-challenges" className="summit-section-title">
            By challenge
          </h2>
          <ul>
            {dex.byChallenge.map((c) => (
              <li key={c.gameId}>
                <Link className="encore-focus-ring" to={`/${c.gameId}`}>
                  {latestChallenge(c.gameId)?.name ?? c.gameId}
                </Link>
                <span>
                  {c.battles} battles, {percent(c.wins, c.battles)} won
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </main>
  );
}

/** `/summit/dex`: the species you have battled with, won with and MVP'd (local + synced history). */
export function SummitDex({ game }: { game: string }) {
  return (
    <SummitSkinProvider>
      <DexInner game={game} />
    </SummitSkinProvider>
  );
}
