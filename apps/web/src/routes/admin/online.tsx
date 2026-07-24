import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminApi } from '../../lib/admin-api.js';
import { AdminPage } from './shell.js';

export function AdminOnline() {
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const tick = () => {
      void adminApi
        .online(5)
        .then((r) => {
          if (!cancelled) setRows(r.sessions);
        })
        .catch((e: Error) => {
          if (!cancelled) setErr(e.message);
        });
    };
    tick();
    const id = window.setInterval(tick, 20_000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, []);

  return (
    <AdminPage title="Online">
      <p className="admin-shell__muted">
        Sessions with last_seen within 5 minutes (poll 20s). Open a signed-in user to change role or
        revoke sessions.
      </p>
      {err && <p className="admin-page__error">{err}</p>}
      <table className="admin-table">
        <thead>
          <tr>
            <th>Session</th>
            <th>Email</th>
            <th>Role</th>
            <th>Last seen</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((s) => {
            const userId = s.user_id ? String(s.user_id) : null;
            return (
              <tr key={String(s.session_id)}>
                <td className="admin-mono">{String(s.session_id).slice(0, 8)}…</td>
                <td>
                  {userId && s.email ? (
                    <Link to={`/admin/users/${userId}`}>{String(s.email)}</Link>
                  ) : s.email ? (
                    String(s.email)
                  ) : (
                    'guest'
                  )}
                </td>
                <td>{s.role ? String(s.role) : '-'}</td>
                <td>{String(s.last_seen_at).slice(0, 19)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </AdminPage>
  );
}
