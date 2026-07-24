import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { adminApi } from '../../lib/admin-api.js';
import { AdminPage } from './shell.js';

export function AdminUserDetail() {
  const { id = '' } = useParams();
  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [assignable, setAssignable] = useState<string[]>([]);
  const [role, setRole] = useState('user');
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [lb, setLb] = useState<Record<string, unknown> | null>(null);

  function reload() {
    void adminApi
      .user(id)
      .then((d) => {
        setData(d);
        const u = d.user as Record<string, unknown>;
        setRole(String(u.role));
      })
      .catch((e: Error) => setErr(e.message));
    void adminApi
      .leaderboardProfile(id)
      .then((p) => setLb(p as Record<string, unknown>))
      .catch(() => setLb(null));
  }

  useEffect(() => {
    reload();
    void adminApi
      .assignableRoles()
      .then((r) => setAssignable(r.assignable))
      .catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (err)
    return (
      <AdminPage title="User">
        <p className="admin-page__error">{err}</p>
      </AdminPage>
    );
  if (!data)
    return (
      <AdminPage title="User">
        <p className="admin-shell__muted">Loading…</p>
      </AdminPage>
    );

  const user = data.user as Record<string, unknown>;
  const plays = (data.plays as Record<string, unknown>[]) ?? [];
  const streaks = (data.streaks as Record<string, unknown>[]) ?? [];

  return (
    <AdminPage title={String(user.email)}>
      <p>
        <Link to="/admin/users">← Users</Link>
      </p>
      <dl className="admin-dl">
        <dt>Role</dt>
        <dd>{String(user.role)}</dd>
        <dt>Verified</dt>
        <dd>{user.email_verified ? 'yes' : 'no'}</dd>
        <dt>BA sessions</dt>
        <dd>{String(data.baSessionCount)}</dd>
      </dl>

      <div className="admin-toolbar">
        <label>
          Set role{' '}
          <select value={role} onChange={(e) => setRole(e.target.value)}>
            {assignable.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="encore-focus-ring"
          onClick={() => {
            void adminApi
              .setRole(id, role)
              .then(() => {
                setMsg('Role updated');
                reload();
              })
              .catch((e: Error) => setErr(e.message));
          }}
        >
          Save role
        </button>
        <button
          type="button"
          className="encore-focus-ring"
          onClick={() => {
            void adminApi
              .revokeSessions(id)
              .then(() => {
                setMsg('Sessions revoked');
                reload();
              })
              .catch((e: Error) => setErr(e.message));
          }}
        >
          Revoke BA sessions
        </button>
        <button
          type="button"
          className="encore-focus-ring"
          onClick={() => {
            void adminApi
              .resendVerification(id)
              .then((r) => setMsg(`Resend: ${r.status}`))
              .catch((e: Error) => setErr(e.message));
          }}
        >
          Resend verify
        </button>
      </div>
      {msg && (
        <p className="admin-shell__muted" role="status">
          {msg}
        </p>
      )}

      <h2>Leaderboard</h2>
      {lb ? (
        <p className="admin-shell__muted">
          {String(lb.displayName || '—')} · opt-in {lb.optIn ? 'yes' : 'no'}
          {lb.hidden ? ' · hidden' : ''}
        </p>
      ) : (
        <p className="admin-shell__muted">No leaderboard profile</p>
      )}
      <div className="admin-toolbar">
        <button
          type="button"
          className="encore-focus-ring"
          onClick={() =>
            void adminApi
              .leaderboardHide(id, true)
              .then(() => {
                setMsg('Hidden from boards');
                reload();
              })
              .catch((e: Error) => setErr(e.message))
          }
        >
          Hide on boards
        </button>
        <button
          type="button"
          className="encore-focus-ring"
          onClick={() =>
            void adminApi
              .leaderboardHide(id, false)
              .then(() => {
                setMsg('Unhidden');
                reload();
              })
              .catch((e: Error) => setErr(e.message))
          }
        >
          Unhide
        </button>
        <button
          type="button"
          className="encore-focus-ring"
          onClick={() =>
            void adminApi
              .leaderboardForceOptOut(id)
              .then(() => {
                setMsg('Forced opt-out + rankings purged');
                reload();
              })
              .catch((e: Error) => setErr(e.message))
          }
        >
          Force opt-out
        </button>
      </div>

      <h2>Streaks</h2>
      <table className="admin-table">
        <thead>
          <tr>
            <th>Game</th>
            <th>Current</th>
            <th>Max</th>
            <th>Last</th>
          </tr>
        </thead>
        <tbody>
          {streaks.map((s) => (
            <tr key={String(s.id)}>
              <td>{String(s.game_id)}</td>
              <td>{String(s.current_streak)}</td>
              <td>{String(s.max_streak)}</td>
              <td>{String(s.last_completed_date ?? '—')}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>Recent plays</h2>
      <table className="admin-table">
        <thead>
          <tr>
            <th>Game</th>
            <th>Mode</th>
            <th>Status</th>
            <th>Seed</th>
            <th>When</th>
          </tr>
        </thead>
        <tbody>
          {plays.map((p) => (
            <tr key={String(p.id)}>
              <td>{String(p.game_id)}</td>
              <td>{String(p.mode)}</td>
              <td>{String(p.status)}</td>
              <td className="admin-mono">{String(p.seed).slice(0, 12)}…</td>
              <td>{String(p.created_at).slice(0, 16)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </AdminPage>
  );
}
