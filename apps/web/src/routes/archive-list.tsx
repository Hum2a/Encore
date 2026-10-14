import { lazy, Suspense, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { BrandHomeLink } from '../components/brand-home-link.js';
import type { ArchiveEntry, Difficulty } from '@encore/shared';
import { fetchArchive } from '../lib/archive.js';
import { enterDelay } from '../lib/enter-delay.js';
import { ensureSession } from '../lib/session.js';
import { isKnownGame, isSummitGameId } from '../games/registry.js';

const SummitArchive = lazy(() =>
  import('../games/summit/summit-archive.js').then((m) => ({ default: m.SummitArchive })),
);

function formatMs(ms: number | null): string {
  if (ms === null) return '-';
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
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

function heatLevel(completed: boolean, elapsedMs: number | null): number {
  if (!completed) return 0;
  if (elapsedMs == null) return 2;
  if (elapsedMs < 60_000) return 4;
  if (elapsedMs < 180_000) return 3;
  return 2;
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
  const known = isKnownGame(game);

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
    return () => {
      cancelled = true;
    };
  }, [game, known]);

  const heatmap = useMemo(() => {
    const byDate = new Map(entries.map((e) => [e.date, e]));
    const cells: { date: string; level: number }[] = [];
    const today = todayIso();
    for (let i = 83; i >= 0; i--) {
      const date = shiftIso(today, -i);
      const e = byDate.get(date);
      cells.push({ date, level: e ? heatLevel(e.completed, e.elapsedMs) : 0 });
    }
    return cells;
  }, [entries]);

  function onPlayDate(e: FormEvent) {
    e.preventDefault();
    if (!pickDate) return;
    navigate(`/${game}/d/${pickDate}`);
  }

  if (!known) {
    return (
      <p className="p-8 encore-enter--soft">
        {game === 'stub' ? 'Stub is not available in production. ' : `Unknown game: ${game}. `}
        <Link to="/" className="encore-focus-ring">
          Back home
        </Link>
      </p>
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
        <h1 className="text-2xl font-bold capitalize encore-enter--brand">{game} archive</h1>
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

      <section className="archive-heat encore-enter encore-enter-delay-3" aria-label="Recent days">
        <h2 className="text-sm font-semibold mb-2">Last 12 weeks</h2>
        <div className="archive-heat__grid">
          {heatmap.map((c) => (
            <Link
              key={c.date}
              to={`/${game}/d/${c.date}`}
              className={`archive-heat__cell archive-heat__cell--l${c.level} encore-focus-ring`}
              title={c.date}
              aria-label={`${c.date}${c.level ? ', cleared' : ''}`}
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
