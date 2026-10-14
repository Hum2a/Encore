import { lazy, Suspense, useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import type {
  Difficulty,
  LeaderboardBoard,
  LeaderboardEntry,
  LeaderboardProfile,
  LeaderboardScope,
} from '@encore/shared';
import { difficultySchema } from '@encore/shared';
import { fetchGameCatalogue, type CataloguePuzzle } from '../lib/catalogue.js';
import { catalogueVersionForGame } from '../lib/catalogue-progress.js';
import { BetaLockedNotice } from '../components/beta-locked.js';
import { getAuthUser } from '../lib/auth.js';
import { useCatalogAccess } from '../lib/beta-access.js';
import { isSummitGameId } from '../games/registry.js';
import {
  acceptFriend,
  fetchLeaderboard,
  fetchLeaderboardProfile,
  listFriends,
  removeFriend,
  requestFriend,
  searchFriends,
  updateLeaderboardProfile,
  type FriendRow,
} from '../lib/leaderboard-api.js';

const SummitLeaderboard = lazy(() =>
  import('../games/summit/summit-leaderboard.js').then((m) => ({ default: m.SummitLeaderboard })),
);

const BOARDS: { id: LeaderboardBoard; label: string }[] = [
  { id: 'daily', label: 'Today' },
  { id: 'streak', label: 'Streaks' },
  { id: 'week', label: 'Week' },
  { id: 'alltime', label: 'All-time' },
  { id: 'catalogue_stats', label: 'Catalogue' },
];

function formatTime(ms: number | undefined | null): string {
  if (ms == null) return '-';
  const total = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function defaultCatalogVersion(gameId: string): string {
  return catalogueVersionForGame(gameId);
}

function boardColumns(board: LeaderboardBoard): [string, string] {
  if (board === 'daily' || board === 'catalogue') return ['Time', 'Hints'];
  if (board === 'streak') return ['Current', 'Best'];
  if (board === 'catalogue_stats') return ['Clears', 'Total time'];
  return ['Clears', 'Best time'];
}

function EntryCells({ board, entry }: { board: LeaderboardBoard; entry: LeaderboardEntry }) {
  if (board === 'daily' || board === 'catalogue') {
    return (
      <>
        <td className="lb-table__num">{formatTime(entry.elapsedMs)}</td>
        <td className="lb-table__num">{entry.hintsUsed ?? 0}</td>
      </>
    );
  }
  if (board === 'streak') {
    return (
      <>
        <td className="lb-table__num">{entry.currentStreak ?? 0}</td>
        <td className="lb-table__num">{entry.maxStreak ?? 0}</td>
      </>
    );
  }
  if (board === 'catalogue_stats') {
    return (
      <>
        <td className="lb-table__num">{entry.clears ?? 0}</td>
        <td className="lb-table__num">{formatTime(entry.bestTimeSumMs)}</td>
      </>
    );
  }
  return (
    <>
      <td className="lb-table__num">{entry.clears ?? 0}</td>
      <td className="lb-table__num">{formatTime(entry.bestTimeMs)}</td>
    </>
  );
}

export function LeaderboardPage() {
  const { game = 'stitch' } = useParams();
  if (isSummitGameId(game)) {
    return (
      <Suspense
        fallback={
          <p className="p-8 encore-enter--soft" role="status">
            Loading…
          </p>
        }
      >
        <SummitLeaderboard game={game} />
      </Suspense>
    );
  }
  return <GridLeaderboardPage game={game} />;
}

function GridLeaderboardPage({ game }: { game: string }) {
  const catalogAccess = useCatalogAccess(game);
  const [searchParams, setSearchParams] = useSearchParams();
  const board = (searchParams.get('board') as LeaderboardBoard) || 'daily';
  const scope = (searchParams.get('scope') as LeaderboardScope) || 'global';
  const difficultyParsed = difficultySchema.safeParse(searchParams.get('difficulty') ?? 'easy');
  const difficulty: Difficulty = difficultyParsed.success ? difficultyParsed.data : 'easy';
  const streakMetric = searchParams.get('streakMetric') === 'max' ? 'max' : 'current';
  const token = searchParams.get('token') ?? '';
  const catalogVersion = searchParams.get('catalogVersion') ?? defaultCatalogVersion(game);

  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [viewerRank, setViewerRank] = useState<number | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [signedIn, setSignedIn] = useState(false);
  const [friends, setFriends] = useState<FriendRow[]>([]);
  const [searchQ, setSearchQ] = useState('');
  const [searchHits, setSearchHits] = useState<{ userId: string; displayName: string }[]>([]);
  const [puzzles, setPuzzles] = useState<CataloguePuzzle[]>([]);
  const [jumpId, setJumpId] = useState('');
  const [lbProfile, setLbProfile] = useState<LeaderboardProfile | null>(null);
  const [lbName, setLbName] = useState('');
  const [lbOptIn, setLbOptIn] = useState(false);
  const [lbBusy, setLbBusy] = useState(false);
  const [lbMsg, setLbMsg] = useState<string | null>(null);
  const [lbErr, setLbErr] = useState<string | null>(null);
  const [boardReload, setBoardReload] = useState(0);

  const setParam = useCallback(
    (key: string, value: string) => {
      const next = new URLSearchParams(searchParams);
      next.set(key, value);
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams],
  );

  const goToPuzzle = useCallback(
    (puzzle: CataloguePuzzle) => {
      const next = new URLSearchParams(searchParams);
      next.set('board', 'catalogue');
      next.set('token', puzzle.token);
      next.set('catalogVersion', defaultCatalogVersion(game));
      next.set('difficulty', puzzle.difficulty);
      setSearchParams(next, { replace: true });
    },
    [game, searchParams, setSearchParams],
  );

  useEffect(() => {
    void getAuthUser()
      .then((u) => setSignedIn(Boolean(u)))
      .catch(() => setSignedIn(false));
  }, []);

  useEffect(() => {
    if (board !== 'catalogue' && board !== 'catalogue_stats') {
      setPuzzles([]);
      return;
    }
    let cancelled = false;
    void fetchGameCatalogue(game)
      .then((cat) => {
        if (!cancelled) setPuzzles(cat.puzzles);
      })
      .catch(() => {
        if (!cancelled) setPuzzles([]);
      });
    return () => {
      cancelled = true;
    };
  }, [game, board]);

  const puzzleIndex = useMemo(
    () => (token ? puzzles.findIndex((p) => p.token === token) : -1),
    [puzzles, token],
  );
  const currentPuzzle = puzzleIndex >= 0 ? puzzles[puzzleIndex] : undefined;
  const prevPuzzle = puzzleIndex > 0 ? puzzles[puzzleIndex - 1] : undefined;
  const nextPuzzle =
    puzzleIndex >= 0 && puzzleIndex < puzzles.length - 1 ? puzzles[puzzleIndex + 1] : undefined;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setErr(null);
    void fetchLeaderboard({
      gameId: game,
      board,
      scope,
      difficulty,
      date: todayIso(),
      streakMetric,
      ...(token ? { token } : {}),
      ...(catalogVersion ? { catalogVersion } : {}),
      limit: 50,
    })
      .then((res) => {
        if (cancelled) return;
        setEntries(res.entries);
        setViewerRank(res.viewerRank);
      })
      .catch((e: Error) => {
        if (!cancelled) setErr(e.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [game, board, scope, difficulty, streakMetric, token, catalogVersion, boardReload]);

  useEffect(() => {
    if (!signedIn) {
      setLbProfile(null);
      setLbName('');
      setLbOptIn(false);
      setFriends([]);
      return;
    }
    void listFriends()
      .then(setFriends)
      .catch(() => setFriends([]));
    void fetchLeaderboardProfile()
      .then((p) => {
        setLbProfile(p);
        setLbName(p.displayName);
        setLbOptIn(p.optIn);
      })
      .catch(() => {
        setLbProfile(null);
        setLbName('');
        setLbOptIn(false);
      });
  }, [signedIn]);

  async function onSearch(e: FormEvent) {
    e.preventDefault();
    try {
      setSearchHits(await searchFriends(searchQ));
    } catch {
      setSearchHits([]);
    }
  }

  async function onSaveOptIn(e: FormEvent) {
    e.preventDefault();
    setLbBusy(true);
    setLbMsg(null);
    setLbErr(null);
    try {
      const profile = await updateLeaderboardProfile({
        displayName: lbName,
        optIn: lbOptIn,
      });
      setLbProfile(profile);
      setLbName(profile.displayName);
      setLbOptIn(profile.optIn);
      setLbMsg(profile.optIn ? 'You are on the boards' : 'Opted out - rankings removed');
      setBoardReload((n) => n + 1);
    } catch (ex) {
      setLbErr(ex instanceof Error ? ex.message : 'Could not save');
    } finally {
      setLbBusy(false);
    }
  }

  function onJumpPuzzle(e: FormEvent) {
    e.preventDefault();
    const id = Number(jumpId);
    if (!Number.isFinite(id)) return;
    const hit = puzzles.find((p) => p.id === id);
    if (hit) {
      goToPuzzle(hit);
      setJumpId('');
    }
  }

  if (catalogAccess === 'loading') {
    return (
      <p className="p-8 encore-enter--soft" role="status">
        Loading…
      </p>
    );
  }
  if (catalogAccess === 'locked') {
    return <BetaLockedNotice />;
  }

  return (
    <div className="lb-page">
      <header className="lb-page__header encore-enter">
        <Link to={`/${game}`} className="lb-page__back encore-focus-ring">
          ← {game}
        </Link>
        <h1 className="lb-page__title">Leaderboard</h1>
        <p className="lb-page__lede">
          {board === 'catalogue' && currentPuzzle
            ? `Puzzle #${currentPuzzle.id} · ${currentPuzzle.difficulty}.`
            : board === 'catalogue'
              ? 'Puzzle ranks.'
              : board === 'catalogue_stats'
                ? 'Catalogue clears (curated puzzles only).'
                : 'Daily and catalogue boards.'}
        </p>
        {board === 'catalogue_stats' ? (
          <p className="lb-page__muted">
            Open any puzzle from the{' '}
            <Link to={`/${game}/catalogue`} className="encore-focus-ring">
              catalogue
            </Link>{' '}
            to see its ranks.
          </p>
        ) : null}
        {board === 'catalogue' ? (
          <div className="lb-puzzle-nav">
            <Link to={`/${game}/catalogue`} className="lb-btn encore-focus-ring">
              Back to catalogue
            </Link>
            <div className="lb-puzzle-nav__browse">
              <button
                type="button"
                className="lb-btn encore-focus-ring"
                disabled={!prevPuzzle}
                onClick={() => prevPuzzle && goToPuzzle(prevPuzzle)}
              >
                ← Prev puzzle
              </button>
              <button
                type="button"
                className="lb-btn encore-focus-ring"
                disabled={!nextPuzzle}
                onClick={() => nextPuzzle && goToPuzzle(nextPuzzle)}
              >
                Next puzzle →
              </button>
            </div>
            <form className="lb-puzzle-nav__jump" onSubmit={onJumpPuzzle}>
              <label htmlFor="lb-jump">
                Go to #
                <input
                  id="lb-jump"
                  type="number"
                  min={1}
                  inputMode="numeric"
                  value={jumpId}
                  onChange={(e) => setJumpId(e.target.value)}
                  className="encore-focus-ring"
                  placeholder={currentPuzzle ? String(currentPuzzle.id) : '1'}
                />
              </label>
              <button type="submit" className="lb-btn lb-btn--primary encore-focus-ring">
                Go
              </button>
            </form>
          </div>
        ) : null}
      </header>

      <div className="lb-page__filters encore-enter encore-enter-delay-1">
        <div className="lb-tabs" role="tablist" aria-label="Board">
          {BOARDS.map((b) => {
            const active = board === b.id || (b.id === 'catalogue_stats' && board === 'catalogue');
            return (
              <button
                key={b.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`lb-tab encore-focus-ring${active ? ' lb-tab--active' : ''}`}
                onClick={() => {
                  const next = new URLSearchParams(searchParams);
                  next.set('board', b.id);
                  if (b.id !== 'catalogue') {
                    next.delete('token');
                  }
                  if (b.id === 'catalogue_stats' || b.id === 'catalogue') {
                    next.set('catalogVersion', defaultCatalogVersion(game));
                  }
                  setSearchParams(next, { replace: true });
                }}
              >
                {b.label}
              </button>
            );
          })}
        </div>
        <div className="lb-tabs" role="group" aria-label="Scope">
          {(['global', 'friends'] as const).map((s) => (
            <button
              key={s}
              type="button"
              className={`lb-tab encore-focus-ring${scope === s ? ' lb-tab--active' : ''}`}
              onClick={() => setParam('scope', s)}
            >
              {s === 'global' ? 'Global' : 'Friends'}
            </button>
          ))}
        </div>
        <label className="lb-select">
          Difficulty
          <select
            value={difficulty}
            onChange={(e) => setParam('difficulty', e.target.value)}
            className="encore-focus-ring"
          >
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </label>
        {board === 'streak' ? (
          <div className="lb-tabs" role="group" aria-label="Streak metric">
            <button
              type="button"
              className={`lb-tab encore-focus-ring${streakMetric === 'current' ? ' lb-tab--active' : ''}`}
              onClick={() => setParam('streakMetric', 'current')}
            >
              Current
            </button>
            <button
              type="button"
              className={`lb-tab encore-focus-ring${streakMetric === 'max' ? ' lb-tab--active' : ''}`}
              onClick={() => setParam('streakMetric', 'max')}
            >
              Best
            </button>
          </div>
        ) : null}
      </div>

      {signedIn ? (
        <section className="lb-optin encore-enter" aria-label="Leaderboard opt-in">
          {lbProfile?.optIn && lbProfile.displayName ? (
            <p className="lb-page__muted lb-optin__status">
              Showing as <strong>{lbProfile.displayName}</strong>
              {lbProfile.optedAt
                ? ` · joined ${new Date(lbProfile.optedAt).toLocaleDateString()}`
                : null}
            </p>
          ) : (
            <p className="lb-optin__title">Join the board</p>
          )}
          <form className="lb-optin__form" onSubmit={(e) => void onSaveOptIn(e)}>
            <label className="lb-optin__field" htmlFor="lb-page-display">
              Public display name
              <input
                id="lb-page-display"
                value={lbName}
                onChange={(e) => setLbName(e.target.value)}
                maxLength={40}
                placeholder="Player"
                autoComplete="nickname"
                className="encore-focus-ring"
              />
            </label>
            <label className="lb-optin__check" htmlFor="lb-page-optin">
              <input
                id="lb-page-optin"
                type="checkbox"
                checked={lbOptIn}
                onChange={(e) => setLbOptIn(e.target.checked)}
              />
              Show me on leaderboards
            </label>
            <div className="lb-optin__actions">
              <button
                type="submit"
                className="lb-btn lb-btn--primary encore-focus-ring"
                disabled={lbBusy}
              >
                {lbBusy ? 'Saving…' : lbProfile?.optIn ? 'Save' : 'Join boards'}
              </button>
              <Link to="/account#leaderboard" className="lb-page__muted encore-focus-ring">
                Account settings
              </Link>
            </div>
            {lbMsg ? (
              <p className="lb-page__muted" role="status">
                {lbMsg}
              </p>
            ) : null}
            {lbErr ? (
              <p className="lb-page__error" role="alert">
                {lbErr}
              </p>
            ) : null}
          </form>
        </section>
      ) : null}

      {viewerRank != null ? (
        <p className="lb-page__rank encore-enter" role="status">
          Your rank: #{viewerRank}
        </p>
      ) : null}

      {err ? (
        <p className="lb-page__error" role="alert">
          {err}
        </p>
      ) : null}

      {loading ? (
        <p className="lb-page__muted" role="status">
          Loading…
        </p>
      ) : entries.length === 0 ? (
        <p className="lb-list__empty encore-enter encore-enter-delay-2">
          {scope === 'friends'
            ? 'No friends on this board yet - add friends below.'
            : 'No entries yet. Be the first.'}
        </p>
      ) : (
        <div className="lb-table-wrap encore-enter encore-enter-delay-2">
          <table className="lb-table">
            <thead>
              <tr>
                <th scope="col" className="lb-table__rank">
                  Rank
                </th>
                <th scope="col" className="lb-table__name">
                  Player
                </th>
                {boardColumns(board).map((label) => (
                  <th key={label} scope="col" className="lb-table__num">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {entries.map((e) => (
                <tr key={e.userId} className={e.isSelf ? 'lb-table__row--self' : undefined}>
                  <td className="lb-table__rank">#{e.rank}</td>
                  <td className="lb-table__name">{e.displayName}</td>
                  <EntryCells board={board} entry={e} />
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {signedIn ? (
        <section
          className="lb-friends encore-enter encore-enter-delay-3"
          aria-labelledby="friends-heading"
        >
          <h2 id="friends-heading" className="lb-friends__title">
            Friends
          </h2>
          <form className="lb-friends__search" onSubmit={(e) => void onSearch(e)}>
            <label htmlFor="lb-search">Find by display name</label>
            <div className="lb-friends__search-row">
              <input
                id="lb-search"
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder="Player name"
                className="encore-focus-ring"
              />
              <button type="submit" className="lb-btn encore-focus-ring">
                Search
              </button>
            </div>
          </form>
          {searchHits.length > 0 ? (
            <ul className="lb-friends__hits">
              {searchHits.map((u) => (
                <li key={u.userId}>
                  <span>{u.displayName}</span>
                  <button
                    type="button"
                    className="lb-btn encore-focus-ring"
                    onClick={() =>
                      void requestFriend(u.userId)
                        .then(() => listFriends())
                        .then(setFriends)
                        .catch(() => undefined)
                    }
                  >
                    Add
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          <ul className="lb-friends__list">
            {friends.map((f) => (
              <li key={f.id}>
                <span>
                  {f.displayName}{' '}
                  <span className="lb-page__muted">
                    ({f.status}
                    {f.incoming ? ' · incoming' : ''})
                  </span>
                </span>
                <span className="lb-friends__actions">
                  {f.incoming ? (
                    <button
                      type="button"
                      className="lb-btn lb-btn--primary encore-focus-ring"
                      onClick={() =>
                        void acceptFriend(f.id)
                          .then(() => listFriends())
                          .then(setFriends)
                      }
                    >
                      Accept
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className="lb-btn encore-focus-ring"
                    onClick={() =>
                      void removeFriend(f.id)
                        .then(() => listFriends())
                        .then(setFriends)
                    }
                  >
                    Remove
                  </button>
                </span>
              </li>
            ))}
          </ul>
          <p className="lb-page__muted">
            Full account settings on{' '}
            <Link to="/account#leaderboard" className="encore-focus-ring">
              Account
            </Link>
            .
          </p>
        </section>
      ) : (
        <p className="lb-page__muted">
          <Link to={`/auth?next=/${game}/leaderboard`}>Sign in</Link> to join boards and add
          friends.
        </p>
      )}
    </div>
  );
}
