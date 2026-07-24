import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import type {
  Difficulty,
  LeaderboardBoard,
  LeaderboardEntry,
  LeaderboardScope,
} from '@encore/shared';
import { difficultySchema } from '@encore/shared';
import { getAuthUser } from '../lib/auth.js';
import {
  acceptFriend,
  fetchLeaderboard,
  listFriends,
  removeFriend,
  requestFriend,
  searchFriends,
  type FriendRow,
} from '../lib/leaderboard-api.js';

const BOARDS: { id: LeaderboardBoard; label: string }[] = [
  { id: 'daily', label: 'Today' },
  { id: 'streak', label: 'Streaks' },
  { id: 'week', label: 'Week' },
  { id: 'alltime', label: 'All-time' },
];

function formatTime(ms: number | undefined | null): string {
  if (ms == null) return '—';
  const total = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function EntryMetric({ board, entry }: { board: LeaderboardBoard; entry: LeaderboardEntry }) {
  if (board === 'daily') {
    return (
      <span>
        {formatTime(entry.elapsedMs)}
        {entry.hintsUsed ? ` · ${entry.hintsUsed}h` : ''}
      </span>
    );
  }
  if (board === 'streak') {
    return (
      <span>
        {entry.currentStreak ?? 0} current · {entry.maxStreak ?? 0} best
      </span>
    );
  }
  return (
    <span>
      {entry.clears ?? 0} clears
      {entry.bestTimeMs != null ? ` · best ${formatTime(entry.bestTimeMs)}` : ''}
    </span>
  );
}

export function LeaderboardPage() {
  const { game = 'zip' } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const board = (searchParams.get('board') as LeaderboardBoard) || 'daily';
  const scope = (searchParams.get('scope') as LeaderboardScope) || 'global';
  const difficultyParsed = difficultySchema.safeParse(searchParams.get('difficulty') ?? 'easy');
  const difficulty: Difficulty = difficultyParsed.success ? difficultyParsed.data : 'easy';
  const streakMetric = searchParams.get('streakMetric') === 'max' ? 'max' : 'current';

  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [viewerRank, setViewerRank] = useState<number | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [signedIn, setSignedIn] = useState(false);
  const [friends, setFriends] = useState<FriendRow[]>([]);
  const [searchQ, setSearchQ] = useState('');
  const [searchHits, setSearchHits] = useState<{ userId: string; displayName: string }[]>([]);

  const setParam = useCallback(
    (key: string, value: string) => {
      const next = new URLSearchParams(searchParams);
      next.set(key, value);
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams],
  );

  useEffect(() => {
    void getAuthUser()
      .then((u) => setSignedIn(Boolean(u)))
      .catch(() => setSignedIn(false));
  }, []);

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
  }, [game, board, scope, difficulty, streakMetric]);

  useEffect(() => {
    if (!signedIn) return;
    void listFriends()
      .then(setFriends)
      .catch(() => setFriends([]));
  }, [signedIn]);

  async function onSearch(e: FormEvent) {
    e.preventDefault();
    try {
      setSearchHits(await searchFriends(searchQ));
    } catch {
      setSearchHits([]);
    }
  }

  return (
    <div className="lb-page">
      <header className="lb-page__header encore-enter">
        <Link to={`/${game}`} className="lb-page__back encore-focus-ring">
          ← {game}
        </Link>
        <h1 className="lb-page__title">Leaderboard</h1>
        <p className="lb-page__lede">Daily clears only. Opt in from Account to appear.</p>
      </header>

      <div className="lb-page__filters encore-enter encore-enter-delay-1">
        <div className="lb-tabs" role="tablist" aria-label="Board">
          {BOARDS.map((b) => (
            <button
              key={b.id}
              type="button"
              role="tab"
              aria-selected={board === b.id}
              className={`lb-tab encore-focus-ring${board === b.id ? ' lb-tab--active' : ''}`}
              onClick={() => setParam('board', b.id)}
            >
              {b.label}
            </button>
          ))}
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
      ) : (
        <ol className="lb-list encore-enter encore-enter-delay-2">
          {entries.length === 0 ? (
            <li className="lb-list__empty">
              {scope === 'friends'
                ? 'No friends on this board yet — add friends below.'
                : 'No entries yet. Be the first.'}
            </li>
          ) : (
            entries.map((e) => (
              <li key={e.userId} className={`lb-row${e.isSelf ? ' lb-row--self' : ''}`}>
                <span className="lb-row__rank">#{e.rank}</span>
                <span className="lb-row__name">{e.displayName}</span>
                <span className="lb-row__metric">
                  <EntryMetric board={board} entry={e} />
                </span>
              </li>
            ))
          )}
        </ol>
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
            Manage opt-in on{' '}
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
