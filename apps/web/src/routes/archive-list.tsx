import { lazy, Suspense, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { BrandHomeLink } from '../components/brand-home-link.js';
import type { ArchiveEntry, Difficulty, StatsResponse } from '@encore/shared';
import { fetchArchive } from '../lib/archive.js';
import { enterDelay } from '../lib/enter-delay.js';
import { ensureSession } from '../lib/session.js';
import { fetchStats } from '../lib/stats.js';
import { isKnownGame, isSummitGameId, listPlayerGames } from '../games/registry.js';
import {
  adjacentMiss,
  archiveMark,
  formatMsShort,
  monthClearsAndBest,
  readJson,
  streakMissLine,
  SWEEP_KEY,
} from '../lib/shell-day.js';
import { ShellChrome, UnknownGame } from './shell-chrome.js';
import './shell-day.css';

const SummitArchive = lazy(() =>
  import('../games/summit/summit-archive.js').then((m) => ({ default: m.SummitArchive })),
);

function formatMs(ms: number | null): string {
  return formatMsShort(ms);
}

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function fullDateName(iso: string): string {
  const [year, month, day] = iso.split('-');
  const name = MONTHS[Number(month) - 1] ?? month;
  return `${name} ${Number(day)}, ${year}`;
}

/** Path-shaped mark. Archive rows do not carry the day's route. */
function StitchPathMark() {
  return (
    <span className="archive-list__thumb" title="Path mark, not this day's route">
      <svg
        className="archive-list__path"
        viewBox="0 0 24 24"
        width="28"
        height="28"
        aria-hidden="true"
      >
        <path
          d="M4 18 L4 8 L12 8 L12 16 L20 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      </svg>
      <span className="sr-only">Path-shaped mark, not this day's route.</span>
    </span>
  );
}

function shiftIso(iso: string, days: number): string {
  const d = new Date(`${iso}T12:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Local seed-derived recent days when API `daily_index` is empty (Stitch replay-any-day). */
function recentLocalEntries(count: number, difficulty: Difficulty = 'easy'): ArchiveEntry[] {
  const today = todayIso();
  const out: ArchiveEntry[] = [];
  for (let i = 1; i <= count; i++) {
    out.push({
      date: shiftIso(today, -i),
      difficulty,
      completed: false,
      elapsedMs: null,
    });
  }
  return out;
}

export function ArchiveList() {
  const { game = 'stitch' } = useParams();
  if (isSummitGameId(game) && isKnownGame(game)) {
    return (
      <Suspense
        fallback={
          <p className="p-8 encore-enter--soft" role="status">
            Loading archive…
          </p>
        }
      >
        <SummitArchive game={game} />
      </Suspense>
    );
  }
  return <GridArchiveList game={game} />;
}

function GridArchiveList({ game }: { game: string }) {
  const navigate = useNavigate();
  const [entries, setEntries] = useState<ArchiveEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);
  const [pickDate, setPickDate] = useState(todayIso());
  const [stats, setStats] = useState<StatsResponse | null>(null);
  const known = isKnownGame(game);
  const displayName = listPlayerGames().find((entry) => entry.id === game)?.displayName ?? game;

  useEffect(() => {
    if (!known) return;
    let cancelled = false;

    async function load() {
      setLoading(true);
      setOffline(false);
      try {
        await ensureSession().catch(() => undefined);
        const data = await fetchArchive(game);
        if (!cancelled) {
          const remote = data.entries;
          setEntries(remote.length > 0 ? remote : recentLocalEntries(30));
        }
      } catch {
        if (!cancelled) {
          setEntries(recentLocalEntries(30));
          setOffline(true);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    void fetchStats(game)
      .then((data) => {
        if (!cancelled) setStats(data);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [game, known]);

  const heatmap = useMemo(() => {
    const byDate = new Map(entries.map((e) => [e.date, e]));
    const cells: { date: string; mark: ReturnType<typeof archiveMark>; sweep: boolean }[] = [];
    const today = todayIso();
    let sweeps: string[] = [];
    try {
      sweeps = readJson<string[]>(localStorage.getItem(SWEEP_KEY), []);
    } catch {
      sweeps = [];
    }
    for (let i = 83; i >= 0; i--) {
      const date = shiftIso(today, -i);
      cells.push({
        date,
        mark: archiveMark(date, today, byDate.get(date)),
        sweep: sweeps.includes(date),
      });
    }
    return cells;
  }, [entries]);

  const misses = heatmap.filter((cell) => cell.mark === 'miss').map((cell) => cell.date);
  const jump = adjacentMiss(misses, pickDate || todayIso());
  const month = monthClearsAndBest(entries, todayIso().slice(0, 7));
  const yesterday = shiftIso(todayIso(), -1);
  const missLine = streakMissLine(
    Boolean(entries.find((entry) => entry.date === yesterday)?.completed),
  );

  function onPlayDate(e: FormEvent) {
    e.preventDefault();
    if (!pickDate) return;
    navigate(`/${game}/d/${pickDate}`);
  }

  if (!known) {
    return game === 'stub' ? (
      <p className="p-8 encore-enter--soft">
        Stub is not available in production.{' '}
        <Link to="/" className="encore-focus-ring">
          Back home
        </Link>
      </p>
    ) : (
      <UnknownGame id={game} />
    );
  }

  if (loading) {
    return (
      <p className="p-8 encore-enter--soft" role="status">
        Loading archive…
      </p>
    );
  }

  return (
    <main className="archive-page mx-auto max-w-lg p-6 space-y-6">
      <header className="space-y-2">
        <p className="encore-enter--soft">
          <BrandHomeLink className="play-nav__home encore-focus-ring text-sm" />
        </p>
        <h1 className="text-2xl font-bold capitalize encore-enter--brand">{displayName} archive</h1>
        <p className="text-sm text-[var(--encore-muted)] encore-enter encore-enter-delay-1">
          Replay any past daily. Seeds are deterministic - every date is playable even offline.
        </p>
        <nav
          className="encore-shell__modes encore-enter encore-enter-delay-2"
          aria-label="Play modes"
        >
          <Link to={`/${game}`} className="encore-shell__mode encore-focus-ring">
            Today
          </Link>
          <Link to={`/${game}/practice`} className="encore-shell__mode encore-focus-ring">
            Practice
          </Link>
          <Link to={`/${game}/catalogue`} className="encore-shell__mode encore-focus-ring">
            Catalogue
          </Link>
          <span className="encore-shell__mode encore-shell__mode--active" aria-current="page">
            Archive
          </span>
        </nav>
      </header>
      <ShellChrome />

      <section className="archive-heat encore-enter encore-enter-delay-3" aria-label="Recent days">
        <h2 className="text-sm font-semibold mb-2">Last 12 weeks</h2>
        <dl className="shell-day-summary">
          <div>
            <dt>Clears this month</dt>
            <dd>{month.clears}</dd>
          </div>
          <div>
            <dt>Best</dt>
            <dd>{formatMs(month.bestMs)}</dd>
          </div>
          <div>
            <dt>Current streak</dt>
            <dd>{stats?.currentStreak ?? '-'}</dd>
          </div>
        </dl>
        {missLine ? <p className="text-sm text-[var(--encore-muted)]">{missLine}</p> : null}
        <div className="shell-day-legend" aria-hidden="true">
          <span>
            <i className="archive-heat__cell--clear" /> Clear
          </span>
          <span>
            <i className="archive-heat__cell--loss" /> Loss
          </span>
          <span>
            <i className="archive-heat__cell--miss" /> Missed
          </span>
        </div>
        <div className="flex flex-wrap gap-2 mb-2">
          <button
            type="button"
            className="shell-day-chip encore-focus-ring"
            disabled={!jump.prev}
            onClick={() => jump.prev && navigate(`/${game}/d/${jump.prev}`)}
          >
            Previous miss
          </button>
          <button
            type="button"
            className="shell-day-chip encore-focus-ring"
            disabled={!jump.next}
            onClick={() => jump.next && navigate(`/${game}/d/${jump.next}`)}
          >
            Next miss
          </button>
        </div>
        <div className="archive-heat__grid">
          {heatmap.map((c) => (
            <button
              key={c.date}
              type="button"
              className={`archive-heat__cell archive-heat__cell--${c.mark}${
                c.sweep ? ' archive-heat__cell--sweep' : ''
              } encore-focus-ring`}
              title={
                c.sweep ? `${fullDateName(c.date)}, every family cleared` : fullDateName(c.date)
              }
              aria-label={fullDateName(c.date)}
              onClick={() => navigate(`/${game}/d/${c.date}`)}
            />
          ))}
        </div>
      </section>

      <form className="space-y-2 encore-enter encore-enter-delay-3" onSubmit={onPlayDate}>
        <label className="block text-sm font-semibold" htmlFor="archive-date">
          Play a specific day
        </label>
        <div className="flex flex-wrap gap-2">
          <input
            id="archive-date"
            type="date"
            max={todayIso()}
            value={pickDate}
            onChange={(e) => setPickDate(e.target.value)}
            className="encore-focus-ring min-h-[44px] rounded-[var(--encore-radius)] border border-[var(--encore-border)] px-3 py-2"
            required
          />
          <button
            type="submit"
            className="encore-focus-ring min-h-[44px] rounded-[var(--encore-radius)] border border-[var(--encore-ink)] bg-[var(--encore-ink)] px-4 py-2 text-sm font-semibold text-white"
          >
            Play
          </button>
        </div>
      </form>

      {offline ? (
        <p className="text-sm text-[var(--encore-muted)]" role="status">
          Showing seed-derived recent days (API offline). Cleared history syncs when connected.
        </p>
      ) : null}

      <ul className="archive-list">
        {entries.map((entry, index) => (
          <li key={entry.date} className="encore-enter--fast" style={enterDelay(index, 0.36)}>
            <Link
              to={`/${game}/d/${entry.date}`}
              className={`archive-list__row encore-focus-ring${entry.completed ? ' archive-list__row--cleared' : ''}`}
            >
              {game === 'stitch' ? <StitchPathMark /> : null}
              <span className="font-medium">{entry.date}</span>
              <span className="archive-list__meta">
                {entry.completed ? `Cleared · ${formatMs(entry.elapsedMs)}` : 'Play'} ·{' '}
                {entry.difficulty}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
