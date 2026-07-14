import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { ArchiveEntry } from '@encore/shared';
import { fetchArchive } from '../lib/archive.js';
import { ensureSession } from '../lib/session.js';

function formatMs(ms: number | null): string {
  if (ms === null) return '—';
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function ArchiveList() {
  const { game = 'stub' } = useParams();
  const [entries, setEntries] = useState<ArchiveEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        await ensureSession();
        const data = await fetchArchive(game);
        if (!cancelled) setEntries(data.entries);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load archive');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [game]);

  if (loading) {
    return (
      <p className="p-8" role="status">
        Loading archive…
      </p>
    );
  }

  if (error) {
    return <p className="p-8 text-[var(--encore-danger)]">{error}</p>;
  }

  return (
    <main className="mx-auto max-w-lg p-6 space-y-6">
      <header className="space-y-2">
        <p>
          <Link to="/" className="play-nav__home encore-focus-ring text-sm">
            Encore
          </Link>
        </p>
        <h1 className="text-2xl font-bold capitalize">{game} archive</h1>
        <p className="text-sm text-[var(--encore-muted)]">
          Replay any past daily puzzle. Stats sync in a later phase.
        </p>
        <Link
          to={`/${game}`}
          className="encore-focus-ring inline-block text-sm text-[var(--encore-accent)] underline"
        >
          Back to today&apos;s puzzle
        </Link>
      </header>

      {entries.length === 0 ? (
        <p className="text-[var(--encore-muted)]" role="status">
          No archived puzzles yet. Complete a daily to see entries here.
        </p>
      ) : (
        <ul className="divide-y divide-[var(--encore-border)] rounded-[var(--encore-radius)] border border-[var(--encore-border)] bg-[var(--encore-surface)]">
          {entries.map((entry) => (
            <li key={entry.date}>
              <Link
                to={`/${game}/d/${entry.date}`}
                className="encore-focus-ring flex items-center justify-between gap-4 px-4 py-3 min-h-[44px] hover:bg-[var(--encore-cell-open)]"
              >
                <span className="font-medium">{entry.date}</span>
                <span className="text-sm text-[var(--encore-muted)]">
                  {entry.completed ? `✓ ${formatMs(entry.elapsedMs)}` : 'Unplayed'} ·{' '}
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
