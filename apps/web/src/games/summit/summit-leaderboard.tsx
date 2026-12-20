import {
  battlePuzzle,
  isSummitTier,
  puzzleContext,
  summitContent,
  SUMMIT_TIERS,
} from '@encore/game-summit';
import type {
  LeaderboardEntry,
  LeaderboardProfile,
  LeaderboardScope,
  SummitDayStats,
} from '@encore/shared';
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BetaLockedNotice } from '../../components/beta-locked.js';
import { SummitContent } from '../../components/summit-content.js';
import { getAuthUser } from '../../lib/auth.js';
import { useCatalogAccess } from '../../lib/beta-access.js';
import { useSummitPrefs } from '../../lib/game-prefs.js';
import {
  fetchLeaderboard,
  fetchLeaderboardProfile,
  fetchSummitDayStats,
  fetchSummitReplay,
} from '../../lib/leaderboard-api.js';
import { utcTodayIso } from '../../lib/play-state-db.js';
import {
  entryBreakdown,
  pipsForLeft,
  replayStateFromJournal,
  SUMMIT_TABS,
  summitTab,
  topPercent,
  type SummitTab,
} from './leaderboard-helpers.js';
import { ReplayViewer } from './replay-viewer.js';
import { SummitSkinProvider } from './slots/index.js';
import { useSkin } from './slots/registry.js';
import { ScoreBreakdownList } from './slots/score-breakdown.js';
import { ScoreChart } from './today-stats.js';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIER_LABEL = { easy: 'Easy', medium: 'Medium', hard: 'Hard' } as const;
const MONTH = /^\d{4}-\d{2}$/;

function SummitLeaderboardInner({ game }: { game: string }) {
  const { slots } = useSkin();
  const [params, setParams] = useSearchParams();
  const today = utcTodayIso();
  const tab = summitTab(params.get('tab'));
  const scope: LeaderboardScope = params.get('scope') === 'friends' ? 'friends' : 'global';
  const dateParam = params.get('date');
  const date = dateParam && ISO_DATE.test(dateParam) && dateParam <= today ? dateParam : today;
  const monthParam = params.get('month');
  const month = monthParam && MONTH.test(monthParam) ? monthParam : today.slice(0, 7);
  const board = SUMMIT_TABS.find((t) => t.id === tab)!.board;
  const tierParam = params.get('difficulty');
  const tier = isSummitTier(tierParam) ? tierParam : 'medium';

  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [viewerRank, setViewerRank] = useState<number | null>(null);
  const [stats, setStats] = useState<SummitDayStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [signedIn, setSignedIn] = useState(false);
  const [profile, setProfile] = useState<LeaderboardProfile | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [replay, setReplay] = useState<{ playId: string; journal: unknown } | null>(null);
  const [replayError, setReplayError] = useState<string | null>(null);

  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    next.set(key, value);
    setParams(next, { replace: true });
  };

  useEffect(() => {
    void getAuthUser()
      .then((user) => {
        setSignedIn(Boolean(user));
        if (user) {
          void fetchLeaderboardProfile()
            .then(setProfile)
            .catch(() => setProfile(null));
        }
      })
      .catch(() => setSignedIn(false));
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setOpen(null);
    void fetchLeaderboard({
      gameId: game,
      board,
      scope,
      difficulty: tier,
      date,
      ...(board === 'battle_season' ? { month } : {}),
      limit: 50,
    })
      .then((res) => {
        if (cancelled) return;
        setEntries(res.entries);
        setViewerRank(res.viewerRank);
      })
      .catch((e: Error) => {
        if (!cancelled) {
          setEntries([]);
          setViewerRank(null);
          setError(e.message);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [game, board, scope, date, month, tier]);

  useEffect(() => {
    if (tab !== 'today') return;
    let cancelled = false;
    setStats(null);
    void fetchSummitDayStats(game, date, tier)
      .then((s) => {
        if (!cancelled) setStats(s);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [game, tab, date, tier]);

  const me = entries.find((e) => e.isSelf) ?? null;
  const closed = date < today;
  const replayState = useMemo(
    () => (replay ? replayStateFromJournal(game, replay.journal) : null),
    [game, replay],
  );

  const openReplay = async (playId: string) => {
    setReplayError(null);
    try {
      const data = await fetchSummitReplay(game, playId);
      setReplay({ playId, journal: data.journal });
    } catch {
      setReplayError('That replay is not available.');
    }
  };

  const emptyText =
    tab === 'today'
      ? date === today
        ? 'Be the first to beat Red today.'
        : 'Nobody is on the board for that day.'
      : scope === 'friends'
        ? null
        : 'Nobody is on this board yet.';

  return (
    <main className="summit-lb">
      <header className="summit-lb__header">
        <Link to={`/${game}`} className="summit-button summit-button--quiet encore-focus-ring">
          Back to Summit
        </Link>
        <h1 className="summit-archive__title">Summit leaderboard</h1>
      </header>

      <div className="summit-lb__controls">
        <div className="summit-lb__tabs" role="tablist" aria-label="Board">
          {SUMMIT_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={t.id === tab}
              className={`summit-lb__tab encore-focus-ring${t.id === tab ? ' summit-lb__tab--active' : ''}`}
              onClick={() => set('tab', t.id as SummitTab)}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="summit-lb__scope" role="group" aria-label="Difficulty">
          {SUMMIT_TIERS.map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={tier === t}
              className={`summit-lb__tab encore-focus-ring${tier === t ? ' summit-lb__tab--active' : ''}`}
              onClick={() => set('difficulty', t)}
            >
              {TIER_LABEL[t]}
            </button>
          ))}
        </div>
        <div className="summit-lb__scope" role="group" aria-label="Who">
          {(['global', 'friends'] as const).map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={scope === s}
              className={`summit-lb__tab encore-focus-ring${scope === s ? ' summit-lb__tab--active' : ''}`}
              onClick={() => set('scope', s)}
            >
              {s === 'global' ? 'Everyone' : 'Friends'}
            </button>
          ))}
        </div>
        {tab === 'today' ? (
          <label className="summit-lb__picker">
            Day{' '}
            <input
              type="date"
              className="encore-focus-ring"
              value={date}
              max={today}
              onChange={(e) => e.target.value && set('date', e.target.value)}
            />
          </label>
        ) : null}
        {tab === 'season' ? (
          <label className="summit-lb__picker">
            Month{' '}
            <input
              type="month"
              className="encore-focus-ring"
              value={month}
              max={today.slice(0, 7)}
              onChange={(e) => e.target.value && set('month', e.target.value)}
            />
          </label>
        ) : null}
      </div>

      {signedIn && profile && !profile.optIn ? (
        <p className="summit-notice">
          You are not on the boards.{' '}
          <Link to="/account#leaderboard" className="encore-focus-ring">
            Opt in from your account
          </Link>{' '}
          to rank (your percentile shows either way).
        </p>
      ) : null}
      {!signedIn ? (
        <p className="summit-notice">
          Sign in and opt in to appear on the board. Guests still see their percentile after
          today&apos;s battle.
        </p>
      ) : null}

      {tab === 'today' && stats?.viewer ? (
        <p className="summit-lb__pinned" role="status">
          Your score {stats.viewer.score}: {topPercent(stats.viewer.percentile)}
          {stats.viewer.rank ? `, rank ${stats.viewer.rank}` : ''}
        </p>
      ) : null}
      {tab !== 'today' && me ? (
        <p className="summit-lb__pinned" role="status">
          Your rank: {viewerRank ?? me.rank}
        </p>
      ) : null}

      {tab === 'today' && stats?.available && stats.plays > 0 ? <ScoreChart stats={stats} /> : null}
      {tab === 'today' && stats && !stats.available ? (
        <p className="summit-lb__hint">
          Today&apos;s score chart appears after your official battle.
        </p>
      ) : null}

      {error ? (
        <p className="summit-notice summit-notice--error" role="alert">
          {error}
        </p>
      ) : null}
      {replayError ? (
        <p className="summit-notice summit-notice--error" role="alert">
          {replayError}
        </p>
      ) : null}

      {loading ? (
        <p role="status">Loading the board…</p>
      ) : entries.length === 0 && scope === 'friends' ? (
        <section
          className="summit-delight-friends-empty"
          aria-labelledby="summit-friends-empty-title"
        >
          <h2 id="summit-friends-empty-title" className="summit-delight-friends-empty__title">
            No friends on this board yet
          </h2>
          <p>
            Friends boards only show people you have accepted as friends on Encore, and only when
            they have opted in to leaderboards.
          </p>
          <ol className="summit-delight-friends-empty__steps">
            <li>Sign in and open Account.</li>
            <li>Search for a friend and send a request, or accept theirs.</li>
            <li>Opt in to leaderboards so you both appear when you play.</li>
          </ol>
          <p>
            <Link to="/account#leaderboard" className="encore-focus-ring">
              Manage friends and leaderboard opt-in
            </Link>
          </p>
        </section>
      ) : entries.length === 0 ? (
        <p className="summit-lb__empty">{emptyText}</p>
      ) : tab === 'today' ? (
        <ol className="summit-lb__list" aria-label={`Battles on ${date}`}>
          {entries.map((entry) => {
            const breakdown = entryBreakdown(entry);
            return (
              <slots.LeaderboardRow
                key={entry.userId}
                rank={entry.rank}
                name={entry.displayName}
                pips={pipsForLeft(entry.left ?? 0)}
                turns={entry.turns ?? 0}
                score={entry.score ?? 0}
                me={Boolean(entry.isSelf)}
                coached={Boolean(entry.coached)}
                expanded={open === entry.userId}
                onToggle={() => setOpen((o) => (o === entry.userId ? null : entry.userId))}
                details={
                  <div className="summit-lb__details">
                    <p>
                      {entry.outcome === 'won' ? 'Won' : entry.outcome === 'draw' ? 'Draw' : 'Lost'}{' '}
                      in {entry.turns} turns, {entry.left ?? 0} left.
                    </p>
                    {breakdown ? <ScoreBreakdownList breakdown={breakdown} /> : null}
                    {closed && entry.playId ? (
                      <button
                        type="button"
                        className="summit-button summit-button--quiet encore-focus-ring"
                        onClick={() => void openReplay(entry.playId!)}
                      >
                        View replay
                      </button>
                    ) : (
                      <p className="summit-lb__hint">
                        Replays open after the day ends (00:00 UTC).
                      </p>
                    )}
                  </div>
                }
              />
            );
          })}
        </ol>
      ) : (
        <table className="summit-lb__table">
          <thead>
            <tr>
              <th scope="col">Rank</th>
              <th scope="col">Player</th>
              {tab === 'season' ? (
                <>
                  <th scope="col">Days</th>
                  <th scope="col">Wins</th>
                  <th scope="col">Points</th>
                </>
              ) : tab === 'streaks' ? (
                <>
                  <th scope="col">Current</th>
                  <th scope="col">Best</th>
                </>
              ) : (
                <>
                  <th scope="col">Wins</th>
                  <th scope="col">Avg</th>
                  <th scope="col">Best</th>
                </>
              )}
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => (
              <tr key={entry.userId} className={entry.isSelf ? 'summit-lb__me' : undefined}>
                <td>{entry.rank}</td>
                <td>
                  {entry.displayName}
                  {entry.isSelf ? <span className="summit-visually-hidden"> (you)</span> : null}
                </td>
                {tab === 'season' ? (
                  <>
                    <td>{entry.daysPlayed ?? 0}</td>
                    <td>{entry.wins ?? 0}</td>
                    <td>{entry.seasonPoints ?? 0}</td>
                  </>
                ) : tab === 'streaks' ? (
                  <>
                    <td>{entry.currentStreak ?? 0}</td>
                    <td>{entry.maxStreak ?? 0}</td>
                  </>
                ) : (
                  <>
                    <td>{entry.wins ?? 0}</td>
                    <td>{entry.avgScore ?? 0}</td>
                    <td>{entry.bestScore ?? 0}</td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {replay && replayState ? (
        <ReplayViewer
          playState={replayState.playState}
          context={puzzleContext(summitContent, battlePuzzle(replayState.playState))}
          onClose={() => setReplay(null)}
          onRejected={() => setReplayError('This replay no longer matches the battle engine.')}
        />
      ) : null}
    </main>
  );
}

/** Summit's leaderboard (section 10.2): Today, Season, Streaks and All-time. */
export function SummitLeaderboard({ game }: { game: string }) {
  const access = useCatalogAccess(game);
  const { prefs } = useSummitPrefs();
  if (access === 'loading') {
    return (
      <p className="p-8 encore-enter--soft" role="status">
        Loading…
      </p>
    );
  }
  if (access === 'locked') return <BetaLockedNotice />;
  return (
    <SummitSkinProvider skinId={prefs.skin}>
      <SummitContent game={game}>
        <SummitLeaderboardInner game={game} />
      </SummitContent>
    </SummitSkinProvider>
  );
}
