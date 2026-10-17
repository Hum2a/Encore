import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminApi } from '../../lib/admin-api.js';
import { refreshAgeLabel } from './admin-day.js';
import { formatWhen, initialFrom, roleBadgeClass } from './admin-ui.js';
import { AdminPage } from './shell.js';

export function AdminOnline() {
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [fetchedAt, setFetchedAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let cancelled = false;
    const tick = () => {
      void adminApi
        .online(5)
        .then((r) => {
          if (!cancelled) {
            setRows(r.sessions);
            setFetchedAt(Date.now());
          }
        })
        .catch((e: Error) => {
          if (!cancelled) setErr(e.message);
        });
    };
    tick();
    const id = window.setInterval(tick, 20_000);
    const clock = window.setInterval(() => setNow(Date.now()), 1000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
      window.clearInterval(clock);
    };
  }, []);

  return (
    <AdminPage title="Online">
      <p className="admin-shell__muted">
        Sessions with last_seen within 5 minutes (poll 20s). Open a signed-in user to change role or
        revoke sessions.
        {fetchedAt != null ? ` ${refreshAgeLabel(fetchedAt, now)}.` : ''}
      </p>
      {err && <p className="admin-page__error">{err}</p>}
      <p className="admin-count">{rows.length} active</p>

      {rows.length === 0 ? (
        <p className="admin-empty">Nobody online right now.</p>
      ) : (
        <ul className="admin-feed">
          {rows.map((s) => {
            const userId = s.user_id ? String(s.user_id) : null;
            const email = s.email ? String(s.email) : null;
            const role = s.role ? String(s.role) : null;
            const label = email ?? 'guest';
            const sessionShort = `${String(s.session_id).slice(0, 8)}…`;

            return (
              <li key={String(s.session_id)} className="admin-feed__item">
                <div
                  className={`admin-feed__avatar admin-feed__presence${email ? '' : ' admin-feed__avatar--guest'}`}
                  aria-hidden
                >
                  {initialFrom(label)}
                </div>
                <div className="admin-feed__main">
                  <p className="admin-feed__title">
                    {userId && email ? <Link to={`/admin/users/${userId}`}>{email}</Link> : label}
                  </p>
                  <p className="admin-feed__meta">
                    <span className="admin-mono">{sessionShort}</span>
                    <span className="admin-feed__meta-sep" aria-hidden>
                      ·
                    </span>
                    <span>Seen {formatWhen(s.last_seen_at)}</span>
                  </p>
                </div>
                <div className="admin-feed__side">
                  <div className="admin-feed__badges">
                    {role ? (
                      <span className={roleBadgeClass(role)}>{role}</span>
                    ) : (
                      <span className="admin-badge">guest</span>
                    )}
                  </div>
                  {userId ? (
                    <div className="admin-feed__actions">
                      <Link to={`/admin/users/${userId}`} className="admin-btn encore-focus-ring">
                        Open
                      </Link>
                    </div>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </AdminPage>
  );
}
