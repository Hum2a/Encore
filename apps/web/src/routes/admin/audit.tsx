import { useEffect, useState } from 'react';
import { adminApi } from '../../lib/admin-api.js';
import { formatWhen, initialFrom } from './admin-ui.js';
import { AdminPage } from './shell.js';

export function AdminAudit() {
  const [events, setEvents] = useState<Record<string, unknown>[]>([]);
  const [action, setAction] = useState('');
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    void adminApi
      .audit()
      .then((r) => setEvents(r.events))
      .catch((e: Error) => setErr(e.message));
  }, []);

  const needle = action.trim().toLowerCase();
  const shown = needle
    ? events.filter((ev) => String(ev.action).toLowerCase().includes(needle))
    : events;

  return (
    <AdminPage title="Audit">
      <p className="admin-shell__muted">Staff action log - who changed what, and when.</p>
      <form
        className="admin-toolbar"
        onSubmit={(e) => {
          e.preventDefault();
        }}
      >
        <label className="admin-field">
          <span className="admin-field__label">Action</span>
          <input
            type="search"
            placeholder="user.role.set"
            value={action}
            onChange={(e) => setAction(e.target.value)}
            aria-label="Filter by action"
          />
        </label>
      </form>
      {err && <p className="admin-page__error">{err}</p>}
      <p className="admin-count">{shown.length} events</p>

      {shown.length === 0 ? (
        <p className="admin-empty">No audit events yet.</p>
      ) : (
        <ul className="admin-feed">
          {shown.map((ev) => {
            const actor = ev.actor_email
              ? String(ev.actor_email)
              : String(ev.actor_user_id).slice(0, 8);
            const actionName = String(ev.action);
            const targetType = ev.target_type ? String(ev.target_type) : null;
            const targetId = ev.target_id ? String(ev.target_id).slice(0, 24) : null;

            return (
              <li key={String(ev.id)} className="admin-feed__item admin-feed__item--timeline">
                <div className="admin-feed__avatar" aria-hidden>
                  {initialFrom(actor)}
                </div>
                <div className="admin-feed__main">
                  <p className="admin-feed__title">{actionName}</p>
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
