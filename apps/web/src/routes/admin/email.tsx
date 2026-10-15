import { useEffect, useState } from 'react';
import { adminApi } from '../../lib/admin-api.js';
import { formatWhen, statusBadgeClass } from './admin-ui.js';
import { AdminPage } from './shell.js';

export function AdminEmail() {
  const [events, setEvents] = useState<Record<string, unknown>[]>([]);
  const [to, setTo] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  function reload() {
    void adminApi
      .emailEvents()
      .then((r) => setEvents(r.events))
      .catch((e: Error) => setErr(e.message));
  }

  useEffect(() => {
    reload();
  }, []);

  return (
    <AdminPage title="Email">
      <p className="admin-shell__muted">
        Transactional log only (no bodies).{' '}
        <a href="https://resend.com/emails" target="_blank" rel="noreferrer">
          Resend dashboard
        </a>
      </p>
      {err && <p className="admin-page__error">{err}</p>}
      {msg && (
        <p className="admin-shell__muted" role="status">
          {msg}
        </p>
      )}

      <section className="admin-panel">
        <div className="admin-panel__header">
          <h2 className="admin-panel__title">Smoke send</h2>
          <p className="admin-panel__lede">Developer-only probe. Sends a real test message.</p>
        </div>
        <form
          className="admin-toolbar"
          onSubmit={(e) => {
            e.preventDefault();
            void adminApi
              .emailSmoke(to)
              .then((r) => {
                setMsg(`Smoke: ${JSON.stringify(r.results)}`);
                reload();
              })
              .catch((e2: Error) => setErr(e2.message));
          }}
        >
          <input
            type="email"
            required
            placeholder="smoke to@"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            aria-label="Smoke recipient"
          />
          <button type="submit" className="admin-btn admin-btn--primary encore-focus-ring">
            Send smoke
          </button>
        </form>
      </section>

      <div className="admin-section-head">
        <h2>Event log</h2>
        <p className="admin-count admin-count--inline">{events.length} events</p>
      </div>

      {events.length === 0 ? (
        <p className="admin-empty">No email events logged yet.</p>
      ) : (
        <ul className="admin-feed">
          {events.map((ev) => {
            const kind = String(ev.kind);
            const status = String(ev.status);
            return (
              <li key={String(ev.id)} className="admin-feed__item">
                <div className="admin-feed__avatar admin-feed__avatar--game" aria-hidden>
                  {kind.slice(0, 3)}
                </div>
                <div className="admin-feed__main">
                  <p className="admin-feed__title">{kind}</p>
                  <p className="admin-feed__meta">
                    <span>{String(ev.to_email)}</span>
                    <span className="admin-feed__meta-sep" aria-hidden>
                      ·
                    </span>
                    <span>{formatWhen(ev.created_at)}</span>
                  </p>
                </div>
                <div className="admin-feed__side">
                  <div className="admin-feed__badges">
                    <span className={statusBadgeClass(status)}>{status}</span>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </AdminPage>
  );
}
