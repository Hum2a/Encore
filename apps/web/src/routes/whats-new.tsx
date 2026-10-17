import { useEffect, useState } from 'react';
import { BrandHomeLink } from '../components/brand-home-link.js';
import { enterDelay } from '../lib/enter-delay.js';
import { markWhatsNewSeen, type WhatsNewEntry } from '../lib/whats-new.js';
import { entryMatchesBucket, LAST_VISIT_KEY, type ReleaseBucket } from '../lib/shell-day.js';
import { listPlayerGames } from '../games/registry.js';
import { LinkedLine, ShellChrome } from './shell-chrome.js';
import './shell-day.css';

function Section({
  title,
  items,
  games,
}: {
  title: string;
  items: string[];
  games: { id: string; name: string }[];
}) {
  if (!items.length) return null;
  return (
    <div className="whats-new__section">
      <h3 className="whats-new__section-title">{title}</h3>
      <ul className="whats-new__list">
        {items.map((item) => (
          <li key={item}>
            <LinkedLine line={item} games={games} />
          </li>
        ))}
      </ul>
    </div>
  );
}

export function WhatsNewPage() {
  const [entries, setEntries] = useState<WhatsNewEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [bucket, setBucket] = useState<'all' | ReleaseBucket>('all');
  const [lastVisit, setLastVisit] = useState<string | null>(null);
  const games = listPlayerGames().map((game) => ({ id: game.id, name: game.displayName }));

  useEffect(() => {
    let cancelled = false;
    try {
      setLastVisit(localStorage.getItem(LAST_VISIT_KEY));
    } catch {
      setLastVisit(null);
    }
    void fetch('/whats-new.json')
      .then(async (res) => {
        if (!res.ok) throw new Error(`Failed to load (${res.status})`);
        return (await res.json()) as WhatsNewEntry[];
      })
      .then((data) => {
        if (cancelled) return;
        const list = Array.isArray(data) ? data : [];
        setEntries(list);
        if (list[0]?.version) markWhatsNewSeen(list[0].version);
        try {
          localStorage.setItem(LAST_VISIT_KEY, new Date().toISOString().slice(0, 10));
        } catch {
          /* ignore */
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const visible = entries?.filter((entry) =>
    entryMatchesBucket(
      [...(entry.added ?? []), ...(entry.changed ?? []), ...(entry.fixed ?? [])],
      bucket,
    ),
  );

  return (
    <div className="auth-page auth-page--wide">
      <ShellChrome />
      <BrandHomeLink back className="auth-page__back encore-focus-ring encore-enter--soft" />
      <h1 className="auth-page__title encore-enter--brand">What's New</h1>
      <p className="auth-page__lead encore-enter encore-enter-delay-1">
        Release notes for Encore - newest first.
      </p>

      {error ? (
        <p className="auth-page__error encore-enter encore-enter-delay-2" role="alert">
          {error}
        </p>
      ) : null}
      {!error && !entries ? (
        <p className="auth-page__lead encore-enter encore-enter-delay-2" role="status">
          Loading…
        </p>
      ) : null}

      {entries && entries.length === 0 ? (
        <p className="auth-page__lead encore-enter encore-enter-delay-2">
          No releases published yet.
        </p>
      ) : null}

      <div className="shell-day-bar" role="group" aria-label="Filter notes">
        {(
          [
            ['all', 'All'],
            ['summit', 'Summit'],
            ['glyph', 'Glyph'],
            ['grids', 'Grids'],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            className={`shell-day-chip encore-focus-ring${bucket === value ? ' catalogue__chip--active' : ''}`}
            aria-pressed={bucket === value}
            onClick={() => setBucket(value)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="whats-new__entries">
        {visible?.map((entry, index) => {
          const unseen = Boolean(lastVisit && entry.date > lastVisit);
          return (
            <article
              key={entry.version}
              className="whats-new__card encore-enter--fast"
              style={enterDelay(index, 0.28)}
            >
              <header className="whats-new__header">
                <h2 className="whats-new__version">
                  v{entry.version}
                  {unseen ? ' · new since your last visit' : ''}
                </h2>
                <time className="whats-new__date" dateTime={entry.date}>
                  {entry.date}
                </time>
              </header>
              {entry.added ? <Section title="Added" items={entry.added} games={games} /> : null}
              {entry.changed ? (
                <Section title="Changed" items={entry.changed} games={games} />
              ) : null}
              {entry.fixed ? <Section title="Fixed" items={entry.fixed} games={games} /> : null}
            </article>
          );
        })}
      </div>
    </div>
  );
}
