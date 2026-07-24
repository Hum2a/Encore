import { useEffect, useState } from 'react';
import { adminApi } from '../../lib/admin-api.js';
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
        />
        <button type="submit" className="encore-focus-ring">
          Send smoke (developer)
        </button>
      </form>
      <table className="admin-table">
        <thead>
          <tr>
            <th>Kind</th>
            <th>To</th>
            <th>Status</th>
            <th>When</th>
          </tr>
        </thead>
        <tbody>
          {events.map((ev) => (
            <tr key={String(ev.id)}>
              <td>{String(ev.kind)}</td>
              <td>{String(ev.to_email)}</td>
              <td>{String(ev.status)}</td>
              <td>{String(ev.created_at).slice(0, 19)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </AdminPage>
  );
}
