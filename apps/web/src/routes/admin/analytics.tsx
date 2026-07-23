import { useEffect, useState } from 'react';
import { adminApi } from '../../lib/admin-api.js';
import { AdminPage } from './shell.js';

export function AdminAnalytics() {
  const [days, setDays] = useState(14);
  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    void adminApi
      .analytics(days)
      .then(setData)
      .catch((e: Error) => setErr(e.message));
  }, [days]);

  const signups = (data?.signups as Record<string, unknown>[]) ?? [];
  const byGame = (data?.byGame as Record<string, unknown>[]) ?? [];

  return (
    <AdminPage title="Analytics">
      <label className="admin-toolbar">
        Days{' '}
        <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
          {[7, 14, 30, 90].map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      </label>
      {err && <p className="admin-page__error">{err}</p>}
      <h2>Signups / day</h2>
      <table className="admin-table">
        <thead>
          <tr>
            <th>Day</th>
            <th>N</th>
          </tr>
        </thead>
        <tbody>
          {signups.map((r) => (
            <tr key={String(r.day)}>
              <td>{String(r.day)}</td>
              <td>{String(r.n)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h2>Plays by game / mode / difficulty / status</h2>
      <table className="admin-table">
        <thead>
          <tr>
            <th>Game</th>
            <th>Mode</th>
            <th>Diff</th>
            <th>Status</th>
            <th>N</th>
          </tr>
        </thead>
        <tbody>
          {byGame.map((r, i) => (
            <tr key={i}>
              <td>{String(r.game_id)}</td>
              <td>{String(r.mode)}</td>
              <td>{String(r.difficulty)}</td>
              <td>{String(r.status)}</td>
              <td>{String(r.n)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </AdminPage>
  );
}
