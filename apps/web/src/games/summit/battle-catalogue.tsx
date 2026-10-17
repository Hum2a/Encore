import { useEffect, useState } from 'react';
import './battle-catalogue.css';
import { Link } from 'react-router-dom';
import { latestChallenge, summitChallengeIds } from '@encore/game-summit/challenges';
import { BetaLockedNotice } from '../../components/beta-locked.js';
import { SERIES_LABEL, summitCatalogEntries } from '../registry.js';
import { useCatalogAccess } from '../../lib/beta-access.js';
import { listAllPlayStates, utcTodayIso } from '../../lib/play-state-db.js';
import {
  BATTLE_REGIONS,
  filterBattleChallenges,
  loadBattleCatalogueFilters,
  saveBattleCatalogueFilters,
  type BattleCatalogueQuickFilter,
} from '../../lib/battle-catalogue.js';
import { SummitBattleCards } from '../../routes/home-summit-cards.js';
import { ShellChrome } from '../../routes/shell-chrome.js';
import { useSummitPrefs } from '../../lib/game-prefs.js';
import { getProgressEpoch, subscribeProgressEpoch } from '../../lib/progress-sync.js';

export function BattleCatalogue() {
  const access = useCatalogAccess('summit');
  const { prefs } = useSummitPrefs();
  const saved = loadBattleCatalogueFilters();
  const [query, setQuery] = useState(saved.query);
  const [generation, setGeneration] = useState(saved.generation);
  const [series, setSeries] = useState(saved.series);
  const [region, setRegion] = useState(saved.region);
  const [quick, setQuick] = useState<BattleCatalogueQuickFilter>(saved.quick);
  const [playRows, setPlayRows] = useState<ReadonlyArray<{ key: string; value: unknown }>>([]);
  const [epoch, setEpoch] = useState(getProgressEpoch);
  const today = utcTodayIso();
  const challenges = summitChallengeIds().map((id) => latestChallenge(id)!);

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
    saveBattleCatalogueFilters({ query, generation, series, region, quick });
  }, [query, generation, series, region, quick]);

  const filtered = filterBattleChallenges(challenges, {
    query,
    generation,
    series,
    region,
    quick,
    today,
    playRows,
    tier: prefs.tier,
  });
  const ids = new Set(filtered.map((challenge) => challenge.id));
  if (access === 'loading') return <p role="status">Loading battles…</p>;
  if (access === 'locked') return <BetaLockedNotice />;
  return (
    <main className="battle-catalogue">
      <Link className="battle-catalogue__back encore-focus-ring" to="/">
        <span aria-hidden="true">←</span> Encore home
      </Link>
      <h1>Battle catalogue</h1>
      <ShellChrome />
      <p className="battle-catalogue__lede">
        Browse trainers, generations and challenge styles. Each challenge has its own daily, archive
        and practice. World Tour exhibitions use Gen 9 rules. Region and ruleset filter separately.
      </p>
      <div className="battle-catalogue__filters">
        <fieldset className="battle-catalogue__quick">
          <legend>Show</legend>
          <label>
            <input
              type="radio"
              name="battle-catalogue-quick"
              checked={quick === 'all'}
              onChange={() => setQuick('all')}
            />
            All challenges
          </label>
          <label>
            <input
              type="radio"
              name="battle-catalogue-quick"
              checked={quick === 'playable-today'}
              onChange={() => setQuick('playable-today')}
            />
            Playable today
          </label>
          <label>
            <input
              type="radio"
              name="battle-catalogue-quick"
              checked={quick === 'unfinished'}
              onChange={() => setQuick('unfinished')}
            />
            My unfinished
          </label>
        </fieldset>
        <div className="battle-catalogue__fields">
          <label>
            Find a battle
            <input
              className="encore-focus-ring"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Trainer, challenge or location"
            />
          </label>
          <label>
            Trainer region
            <select
              className="encore-focus-ring"
              value={region}
              onChange={(event) => setRegion(event.target.value)}
            >
              <option value="all">All regions</option>
              {BATTLE_REGIONS.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Generation
            <select
              className="encore-focus-ring"
              value={generation}
              onChange={(event) => setGeneration(event.target.value)}
            >
              <option value="all">All generations</option>
              {Array.from({ length: 9 }, (_, i) => (
                <option key={i + 1} value={`gen${i + 1}`}>
                  Generation {i + 1}
                  {challenges.some((c) => c.ruleset === `gen${i + 1}`) ? '' : ' (coming later)'}
                </option>
              ))}
            </select>
          </label>
          <label>
            Challenge type
            <select
              className="encore-focus-ring"
              value={series}
              onChange={(event) => setSeries(event.target.value)}
            >
              <option value="all">All types</option>
              {[...new Set(challenges.map((c) => c.series))].map((id) => (
                <option key={id} value={id}>
                  {SERIES_LABEL[id] ?? id}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
      <p className="battle-catalogue__count" role="status">
        {filtered.length} {filtered.length === 1 ? 'challenge' : 'challenges'}
      </p>
      <h2 className="sr-only">Challenges</h2>
      {filtered.length ? (
        <SummitBattleCards
          browseLink={false}
          entries={summitCatalogEntries().filter((entry) => ids.has(entry.id))}
          today={today}
          unlocked={() => true}
          locked={() => null}
          actions={(entry) => (
            <div className="battle-catalogue__actions">
              <Link className="home-cta home-cta--primary encore-focus-ring" to={`/${entry.id}`}>
                Daily battle
              </Link>
              <Link
                className="home-cta home-cta--secondary encore-focus-ring"
                to={`/${entry.id}/practice`}
              >
                Practice
              </Link>
              <Link
                className="home-cta home-cta--secondary encore-focus-ring"
                to={`/${entry.id}/archive`}
              >
                Archive
              </Link>
            </div>
          )}
        />
      ) : (
        <p className="battle-catalogue__empty">
          No battles match these filters. More generations will join the rotation as their teams are
          ready.
        </p>
      )}
      <p className="battle-catalogue__notice">
        Summit is not affiliated with Nintendo, Game Freak or The Pokémon Company.{' '}
        <Link className="encore-focus-ring" to="/summit">
          About Summit and credits
        </Link>
      </p>
    </main>
  );
}
