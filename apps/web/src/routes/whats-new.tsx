import { useEffect, useState } from 'react';
import { BrandHomeLink } from '../components/brand-home-link.js';
import { enterDelay } from '../lib/enter-delay.js';
import { markWhatsNewSeen, type WhatsNewEntry } from '../lib/whats-new.js';

function Section({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <div className="whats-new__section">
      <h3 className="whats-new__section-title">{title}</h3>
      <ul className="whats-new__list">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

export function WhatsNewPage() {
  const [entries, setEntries] = useState<WhatsNewEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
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
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="auth-page auth-page--wide">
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

      <div className="whats-new__entries">
        {entries?.map((entry, index) => (
          <article
            key={entry.version}
            className="whats-new__card encore-enter--fast"
            style={enterDelay(index, 0.28)}
          >
            <header className="whats-new__header">
              <h2 className="whats-new__version">v{entry.version}</h2>
              <time className="whats-new__date" dateTime={entry.date}>
                {entry.date}
              </time>
            </header>
            {entry.added ? <Section title="Added" items={entry.added} /> : null}
            {entry.changed ? <Section title="Changed" items={entry.changed} /> : null}
            {entry.fixed ? <Section title="Fixed" items={entry.fixed} /> : null}
          </article>
        ))}
      </div>
    </div>
  );
}
