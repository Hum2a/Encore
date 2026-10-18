import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { BrandHomeLink } from '../components/brand-home-link.js';
import {
  fetchGameCatalogue,
  hasGameCatalogue,
  type CatalogueDifficulty,
  type CatalogueFile,
  type CataloguePuzzle,
} from '../lib/catalogue.js';
import {
  addBonusPuzzle,
  curatedClearedCount,
  endlessUnlocked,
  getCatalogueProgress,
  catalogueVersionForGame,
  type CatalogueBonusEntry,
  type CatalogueProgress,
} from '../lib/catalogue-progress.js';
import { track } from '../lib/analytics.js';
import { fetchEntitlement } from '../lib/billing-api.js';
import { enterDelay } from '../lib/enter-delay.js';
import { hasPlayState, playStateKey } from '../lib/play-state-db.js';
import { BetaLockedNotice } from '../components/beta-locked.js';
import { GlyphDrillPicker } from '../games/glyph-drill-picker.js';
import { isGlyphGameId, isSummitGameId, listPlayerGames } from '../games/registry.js';
import { useCatalogAccess } from '../lib/beta-access.js';
import { useProgressEpoch } from '../lib/use-progress-epoch.js';
import { relativeDayLabel, sortCatalogue, type CatalogueSort } from '../lib/shell-day.js';
import { utcTodayIso } from '../lib/play-state-db.js';
import { ShellChrome } from './shell-chrome.js';
import './shell-day.css';

function catalogueVersion(gameId: string): string {
  return catalogueVersionForGame(gameId);
}

type Difficulty = CatalogueDifficulty;
type Filter = 'all' | Difficulty | 'uncleared';

const PAGE_SIZE = 50;

function formatMs(ms: number): string {
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function CataloguePage() {
  const { game = 'stitch' } = useParams();
  const navigate = useNavigate();
  const catalogAccess = useCatalogAccess(game);
  const displayName =
    listPlayerGames().find((g) => g.id === game)?.displayName ??
    game.charAt(0).toUpperCase() + game.slice(1);
  const showBattleScore = isSummitGameId(game);
  const [catalog, setCatalog] = useState<CatalogueFile | null>(null);
  const [progress, setProgress] = useState<CatalogueProgress | null>(null);
  const [inProgress, setInProgress] = useState<Record<string, boolean>>({});
  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState<CatalogueSort>('unsolved');
  const [page, setPage] = useState(0);
  const [premiumEntitled, setPremiumEntitled] = useState(false);
  const [billingEnabled, setBillingEnabled] = useState(true);
  const [billingReady, setBillingReady] = useState(false);
  const [billingError, setBillingError] = useState(false);
  const [billingRetry, setBillingRetry] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const progressEpoch = useProgressEpoch();

  const reloadProgress = useCallback(
    async (puzzles: CataloguePuzzle[], bonus: CatalogueBonusEntry[]) => {
      const next = await getCatalogueProgress(game, catalogueVersion(game));
      setProgress(next);
      const tokens = [
        ...puzzles.map((p) => p.token),
        ...bonus.map((b) => b.token),
        ...next.bonus.map((b) => b.token),
      ];
      const unique = [...new Set(tokens)];
      const flags: Record<string, boolean> = {};
      await Promise.all(
        unique.map(async (token) => {
          flags[token] = await hasPlayState(playStateKey(game, `practice:${token}`));
        }),
      );
      setInProgress(flags);
    },
    [game],
  );

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        if (!hasGameCatalogue(game)) {
          throw new Error('Catalogue is not available for this game yet');
        }
        const data = await fetchGameCatalogue(game);
        if (cancelled) return;
        setCatalog(data);
        track('catalogue.open', { gameId: game, puzzleCount: data.puzzles.length });
        await reloadProgress(data.puzzles, []);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load catalogue');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [game, reloadProgress]);

  useEffect(() => {
    if (!catalog) return;
    void reloadProgress(catalog.puzzles, progress?.bonus ?? []);
  }, [progressEpoch]); // eslint-disable-line react-hooks/exhaustive-deps -- hydrate refresh only

  useEffect(() => {
    let cancelled = false;
    setBillingReady(false);
    setBillingError(false);
    void fetchEntitlement()
      .then((e) => {
        if (cancelled) return;
        setBillingEnabled(e.billingEnabled);
        setPremiumEntitled(e.entitled);
        setBillingReady(true);
      })
      .catch(() => {
        if (!cancelled) {
          setBillingError(true);
          setBillingReady(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [game, billingRetry]);

  const curatedTokens = useMemo(() => catalog?.puzzles.map((p) => p.token) ?? [], [catalog]);
  const cleared = progress ? curatedClearedCount(progress, curatedTokens) : 0;
  const total = catalog?.counts.total ?? curatedTokens.length;
  const clearedAll = endlessUnlocked(cleared, total);
  /** Premium (or trial) unlocks Generate more; clearing all curated is no longer enough alone. */
  const canGenerateMore = billingReady && !billingError && (!billingEnabled || premiumEntitled);

  const filtered = useMemo(() => {
    if (!catalog || !progress) return [];
    const rows = catalog.puzzles.filter((p) => {
      if (filter === 'uncleared') return !progress.completed[p.token];
      if (filter === 'all') return true;
      return p.difficulty === filter;
    });
    return sortCatalogue(rows, sort, (token) => Boolean(progress.completed[token]));
  }, [catalog, filter, progress, sort]);

  /** Next uncleared curated puzzle in catalogue order (id ascending); resume in-progress first. */
  const nextChronological = useMemo(() => {
    if (!catalog || !progress) return null;
    const pool =
      filter === 'easy' || filter === 'medium' || filter === 'hard'
        ? catalog.puzzles.filter((p) => p.difficulty === filter)
        : catalog.puzzles;
    const uncleared = pool.filter((p) => !progress.completed[p.token]);
    if (uncleared.length === 0) return null;
    const mid = uncleared.find((p) => inProgress[p.token]);
    return mid ?? uncleared[0] ?? null;
  }, [catalog, progress, filter, inProgress]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageItems = filtered.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);

  useEffect(() => {
    setPage(0);
  }, [filter]);

  const playHref = (token: string, difficulty: Difficulty) =>
    `/${game}/practice?token=${encodeURIComponent(token)}&difficulty=${difficulty}`;

  async function onGenerateMore() {
    if (!progress) return;
    if (!canGenerateMore) {
      track('premium.generate_blocked', { gameId: game });
      navigate('/premium');
      return;
    }
    setGenerating(true);
    try {
      const difficulty: Difficulty =
        filter === 'easy' || filter === 'medium' || filter === 'hard' ? filter : 'medium';
      const token = crypto.randomUUID();
      await addBonusPuzzle(game, catalogueVersion(game), token, difficulty);
      navigate(playHref(token, difficulty));
    } finally {
      setGenerating(false);
    }
  }

  if (catalogAccess === 'locked') {
    return <BetaLockedNotice />;
  }

  if (loading || catalogAccess === 'loading') {
    return (
      <p className="p-8 encore-enter--soft" role="status">
        <span className="encore-skeleton" aria-hidden="true" />
        <span className="sr-only">Loading catalogue…</span>
      </p>
    );
  }

  if (error || !catalog || !progress) {
    return (
      <main className="catalogue">
        <p className="catalogue__error encore-enter" role="alert">
          {error ?? 'Catalogue unavailable'}
        </p>
        <BrandHomeLink back className="catalogue__back encore-enter encore-enter-delay-1" />
      </main>
    );
  }

  return (
    <main className="catalogue">
      <header className="catalogue__header">
        <p className="encore-enter--soft">
          <BrandHomeLink back className="catalogue__back encore-focus-ring" />
        </p>
        <div className="catalogue__title-row">
          <h1 className="catalogue__title encore-enter--brand">{displayName} catalogue</h1>
          <p
            className={`catalogue__progress encore-enter encore-enter-delay-1${cleared > 0 ? ' catalogue__progress--lit' : ''}${clearedAll ? ' catalogue__progress--complete' : ''}`}
            aria-live="polite"
          >
            {cleared} / {total} cleared
          </p>
        </div>
        <p className="catalogue__lede encore-enter encore-enter-delay-1">
          A curated set of practice puzzles. Progress is saved on this device
          {canGenerateMore ? ' - endless Generate more unlocked.' : '.'}
        </p>
        <nav className="catalogue__modes encore-enter encore-enter-delay-2" aria-label="Game modes">
          <Link to={`/${game}`} className="catalogue__mode encore-focus-ring">
            Today
          </Link>
          <Link to={`/${game}/practice`} className="catalogue__mode encore-focus-ring">
            Practice
          </Link>
          <span className="catalogue__mode catalogue__mode--active" aria-current="page">
            Catalogue
          </span>
          <Link to={`/${game}/archive`} className="catalogue__mode encore-focus-ring">
            Archive
          </Link>
          <Link
            to={`/${game}/leaderboard?board=catalogue_stats&catalogVersion=${encodeURIComponent(catalogueVersion(game))}`}
            className="catalogue__mode encore-focus-ring"
          >
            Catalogue ranks
          </Link>
        </nav>
      </header>
      <ShellChrome />

      <section
        className={`catalogue__endless encore-enter encore-enter-delay-3${canGenerateMore ? ' catalogue__endless--unlocked' : ''}`}
        aria-label="Endless generation"
      >
        {!billingReady || billingError ? (
          <>
            <p className="catalogue__banner catalogue__banner--muted" role="status">
              {billingError
                ? 'Could not check Generate more access. Your curated puzzles are still available.'
                : 'Checking Generate more access…'}
            </p>
            {billingError ? (
              <button
                type="button"
                className="catalogue__generate encore-focus-ring"
                onClick={() => setBillingRetry((value) => value + 1)}
              >
                Try again
              </button>
            ) : null}
          </>
        ) : canGenerateMore ? (
          <>
            <p className="catalogue__banner">
              {clearedAll
                ? 'All curated puzzles cleared. Generate endless random puzzles.'
                : 'Generate endless random puzzles anytime.'}
            </p>
            <button
              type="button"
              className="catalogue__generate encore-focus-ring"
              onClick={() => void onGenerateMore()}
              disabled={generating}
            >
              {generating ? 'Opening…' : 'Generate more'}
            </button>
          </>
        ) : (
          <>
            <p className="catalogue__banner catalogue__banner--muted">
              Keep going with Encore Premium. Explore current pricing and trial availability.
              {clearedAll ? ' Nice work clearing the catalogue!' : ''}
            </p>
            <Link to="/premium" className="catalogue__generate encore-focus-ring">
              Unlock with Premium
            </Link>
          </>
        )}
      </section>

      {isGlyphGameId(game) ? (
        <section
          className="catalogue__drills encore-enter encore-enter-delay-3"
          aria-labelledby="catalogue-glyph-drills"
        >
          <h2 id="catalogue-glyph-drills" className="catalogue__drills-title">
            Practice drills
          </h2>
          <p className="catalogue__drills-lede">
            Focused practice runs - no streaks, same Glyph boards.
          </p>
          <GlyphDrillPicker gameId={game} difficulty="easy" />
        </section>
      ) : null}

      <div
        className="catalogue__filters encore-enter encore-enter-delay-4"
        role="group"
        aria-label="Filter puzzles"
      >
        {(
          [
            ['all', 'All'],
            ['easy', 'Easy'],
            ['medium', 'Medium'],
            ['hard', 'Hard'],
            ['uncleared', 'Not cleared'],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            className={`catalogue__chip encore-focus-ring${filter === value ? ' catalogue__chip--active' : ''}`}
            onClick={() => setFilter(value)}
            aria-pressed={filter === value}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="catalogue__filters" role="group" aria-label="Sort puzzles">
        {(
          [
            ['unsolved', 'Unsolved'],
            ['newest', 'Newest'],
            ['difficulty', 'Difficulty'],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            className={`catalogue__chip encore-focus-ring${sort === value ? ' catalogue__chip--active' : ''}`}
            onClick={() => setSort(value)}
            aria-pressed={sort === value}
          >
            {label}
          </button>
        ))}
      </div>

      {nextChronological ? (
        <div className="catalogue__next-bar encore-enter encore-enter-delay-4">
          <p className="catalogue__next-copy">
            Next up <span className="catalogue__next-id">#{nextChronological.id}</span>
            <span className={`catalogue__diff catalogue__diff--${nextChronological.difficulty}`}>
              {nextChronological.difficulty}
            </span>
            {inProgress[nextChronological.token] ? ' · in progress' : ''}
          </p>
          <Link
            className="catalogue__next-play encore-focus-ring"
            to={playHref(nextChronological.token, nextChronological.difficulty)}
            onClick={() =>
              track('catalogue.next', {
                gameId: game,
                token: nextChronological.token,
                puzzleId: nextChronological.id,
              })
            }
          >
            {inProgress[nextChronological.token] ? 'Resume next' : 'Next puzzle'}
          </Link>
        </div>
      ) : clearedAll ? (
        <p className="catalogue__next-bar catalogue__next-bar--done encore-enter encore-enter-delay-4">
          Catalogue cleared - generate more above, or replay any row.
        </p>
      ) : null}

      {catalog.puzzles.length === 0 ? (
        <p className="catalogue__next-bar">
          Nothing is in this catalogue yet.{' '}
          <Link className="encore-focus-ring" to="/">
            Back home
          </Link>
        </p>
      ) : null}

      <ul className="catalogue__list">
        {pageItems.map((puzzle, index) => {
          const done = Boolean(progress.completed[puzzle.token]);
          const mid = inProgress[puzzle.token] && !done;
          const completion = progress.completed[puzzle.token];
          const best = completion?.bestTimeMs;
          const bestScore = completion?.bestBattleScore;
          const ranksHref = `/${game}/leaderboard?board=catalogue&token=${encodeURIComponent(puzzle.token)}&catalogVersion=${encodeURIComponent(catalogueVersion(game))}&difficulty=${encodeURIComponent(puzzle.difficulty)}`;
          return (
            <li
              key={puzzle.token}
              className={`catalogue__row encore-enter--fast${done ? ' catalogue__row--cleared' : ''}${mid ? ' catalogue__row--progress' : ''}`}
              style={enterDelay(index, 0.44)}
            >
              <div className="catalogue__row-main">
                <Link
                  className="catalogue__id catalogue__id--link encore-focus-ring"
                  to={playHref(puzzle.token, puzzle.difficulty)}
                  title={`Play puzzle #${puzzle.id}`}
                >
                  #{puzzle.id}
                </Link>
                <span className={`catalogue__diff catalogue__diff--${puzzle.difficulty}`}>
                  {puzzle.difficulty}
                </span>
                <span className="catalogue__status">
                  {done
                    ? showBattleScore
                      ? `Cleared ${relativeDayLabel(completion?.completedAt ?? utcTodayIso(), utcTodayIso())}${bestScore != null ? ` · best ${bestScore}` : ''}${best != null ? ` · ${formatMs(best)}` : ''}`
                      : `Cleared ${relativeDayLabel(completion?.completedAt ?? utcTodayIso(), utcTodayIso())}${best != null ? ` · ${formatMs(best)}` : ''}`
                    : mid
                      ? 'In progress'
                      : 'New'}
                </span>
              </div>
              <div className="catalogue__row-actions">
                <Link className="catalogue__board encore-focus-ring" to={ranksHref}>
                  Ranks
                </Link>
                <Link
                  className={`catalogue__play encore-focus-ring${done ? ' catalogue__play--cleared' : ''}`}
                  to={playHref(puzzle.token, puzzle.difficulty)}
                >
                  {mid ? 'Resume' : done ? 'Replay' : 'Play'}
                </Link>
              </div>
            </li>
          );
        })}
      </ul>

      {pageCount > 1 && (
        <div className="catalogue__pager">
          <button
            type="button"
            className="catalogue__chip encore-focus-ring"
            disabled={page === 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
          >
            Previous page
          </button>
          <span className="catalogue__page-label">
            Page {page + 1} / {pageCount}
          </span>
          <button
            type="button"
            className="catalogue__chip encore-focus-ring"
            disabled={page >= pageCount - 1}
            onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))}
          >
            Next page
          </button>
        </div>
      )}

      {progress.bonus.length > 0 && (
        <section className="catalogue__bonus" aria-labelledby="bonus-heading">
          <h2 id="bonus-heading" className="catalogue__bonus-title">
            Bonus puzzles
          </h2>
          <ul className="catalogue__list">
            {progress.bonus.map((b, index) => {
              const done = Boolean(progress.completed[b.token]);
              const mid = inProgress[b.token] && !done;
              const best = progress.completed[b.token]?.bestTimeMs;
              return (
                <li
                  key={b.token}
                  className={`catalogue__row${done ? ' catalogue__row--cleared' : ''}${mid ? ' catalogue__row--progress' : ''}`}
                >
                  <div className="catalogue__row-main">
                    <span className="catalogue__id">B{index + 1}</span>
                    <span className={`catalogue__diff catalogue__diff--${b.difficulty}`}>
                      {b.difficulty}
                    </span>
                    <span className="catalogue__status">
                      {done
                        ? `Cleared${best != null ? ` · ${formatMs(best)}` : ''}`
                        : mid
                          ? 'In progress'
                          : 'New'}
                    </span>
                  </div>
                  <Link
                    className={`catalogue__play encore-focus-ring${done ? ' catalogue__play--cleared' : ''}`}
                    to={playHref(b.token, b.difficulty)}
                  >
                    {mid ? 'Resume' : done ? 'Replay' : 'Play'}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </main>
  );
}
