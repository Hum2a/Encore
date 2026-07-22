import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import type { ArchiveEntry } from '@encore/shared';
import { fetchArchive } from '../lib/archive.js';
import { enterDelay } from '../lib/enter-delay.js';
import { ensureSession } from '../lib/session.js';

function formatMs(ms: number | null): string {
  if (ms === null) return '—';
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function ArchiveList() {
  const { game = 'stub' } = useParams();
  const navigate = useNavigate();
  const [entries, setEntries] = useState<ArchiveEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);
  const [pickDate, setPickDate] = useState(todayIso());

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setOffline(false);
      try {
        await ensureSession().catch(() => undefined);
        const data = await fetchArchive(game);
        if (!cancelled) setEntries(data.entries);
      } catch {
        if (!cancelled) {
          setEntries([]);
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
  }, [game]);

  function onPlayDate(e: FormEvent) {
    e.preventDefault();
    if (!pickDate) return;
    navigate(`/${game}/d/${pickDate}`);
  }

  if (loading) {
    return (
      <p className="p-8" role="status">
        Loading archive…
      </p>
    );
  }

  return (
    <main className="mx-auto max-w-lg p-6 space-y-6">
      <header className="space-y-2">
        <p className="encore-enter--soft">
          <Link to="/" className="play-nav__home encore-focus-ring text-sm">
            Encore
          </Link>
        </p>
        <h1 className="text-2xl font-bold capitalize encore-enter--brand">{game} archive</h1>
        <p className="text-sm text-[var(--encore-muted)] encore-enter encore-enter-delay-1">
          Replay any past daily puzzle. Completed days sync when the API is connected.
        </p>
        <Link
          to={`/${game}`}
          className="encore-focus-ring inline-block text-sm text-[var(--encore-accent)] underline encore-enter encore-enter-delay-2"
        >
          Back to today&apos;s puzzle
        </Link>
      </header>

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
        <p className="text-sm text-[var(--encore-muted)] encore-enter encore-enter-delay-4" role="status">
          History is unavailable without a database session. Use the date picker above to replay any
          day locally.
        </p>
      ) : entries.length === 0 ? (
        <p className="text-[var(--encore-muted)] encore-enter encore-enter-delay-4" role="status">
          No archived puzzles yet. Complete a daily to see entries here.
        </p>
      ) : (
        <ul className="archive-list">
          {entries.map((entry, index) => (
            <li key={entry.date} className="encore-enter--fast" style={enterDelay(index, 0.36)}>
              <Link
                to={`/${game}/d/${entry.date}`}
                className={`archive-list__row encore-focus-ring${entry.completed ? ' archive-list__row--cleared' : ''}`}
              >
                <span className="font-medium">{entry.date}</span>
                <span className="archive-list__meta">
                  {entry.completed ? `Cleared · ${formatMs(entry.elapsedMs)}` : 'Unplayed'} ·{' '}
                  {entry.difficulty}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
