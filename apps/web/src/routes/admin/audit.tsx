import { useEffect, useState } from 'react';
import { adminApi } from '../../lib/admin-api.js';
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
      {err && <p className="admin-page__error">{err}</p>}
      <table className="admin-table">
        <thead>
          <tr>
            <th>When</th>
            <th>Actor</th>
            <th>Action</th>
            <th>Target</th>
          </tr>
        </thead>
        <tbody>
          {events.map((ev) => (
            <tr key={String(ev.id)}>
              <td>{String(ev.created_at).slice(0, 19)}</td>
              <td>
                {ev.actor_email ? String(ev.actor_email) : String(ev.actor_user_id).slice(0, 8)}
              </td>
              <td>{String(ev.action)}</td>
              <td>
                {ev.target_type ? `${String(ev.target_type)}:` : ''}
                {ev.target_id ? String(ev.target_id).slice(0, 24) : '-'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </AdminPage>
  );
}
