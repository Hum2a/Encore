import { useEffect, useState } from 'react';
import { adminApi } from '../../lib/admin-api.js';
import { formatWhen, initialFrom } from './admin-ui.js';
import { AdminPage } from './shell.js';

export function AdminAudit() {
  const [events, setEvents] = useState<Record<string, unknown>[]>([]);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    void adminApi
      .audit()
      .then((r) => setEvents(r.events))
      .catch((e: Error) => setErr(e.message));
  }, []);

  return (
    <AdminPage title="Audit">
      <p className="admin-shell__muted">Staff action log - who changed what, and when.</p>
      {err && <p className="admin-page__error">{err}</p>}
      <p className="admin-count">{events.length} events</p>

      {events.length === 0 ? (
        <p className="admin-empty">No audit events yet.</p>
      ) : (
        <ul className="admin-feed">
          {events.map((ev) => {
            const actor = ev.actor_email
              ? String(ev.actor_email)
              : String(ev.actor_user_id).slice(0, 8);
            const action = String(ev.action);
            const targetType = ev.target_type ? String(ev.target_type) : null;
            const targetId = ev.target_id ? String(ev.target_id).slice(0, 24) : null;

            return (
              <li key={String(ev.id)} className="admin-feed__item admin-feed__item--timeline">
                <div className="admin-feed__avatar" aria-hidden>
                  {initialFrom(actor)}
                </div>
                <div className="admin-feed__main">
                  <p className="admin-feed__title">{action}</p>
                  <p className="admin-feed__meta">
                    <span>{actor}</span>
                    <span className="admin-feed__meta-sep" aria-hidden>
                      ·
                    </span>
                    <span>{formatWhen(ev.created_at)}</span>
                  </p>
                  <p className="admin-feed__detail">
                    {targetType || targetId ? (
                      <>
                        {targetType ? <span className="admin-badge">{targetType}</span> : null}{' '}
                        {targetId ? <span className="admin-mono">{targetId}</span> : '-'}
                      </>
                    ) : (
                      'No target'
                    )}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </AdminPage>
  );
}
