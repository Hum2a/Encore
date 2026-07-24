import { useEffect, useState } from 'react';
import { adminApi } from '../../lib/admin-api.js';
import { AdminPage } from './shell.js';

export function AdminPlays() {
  const [game, setGame] = useState('');
  const [status, setStatus] = useState('');
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [err, setErr] = useState<string | null>(null);

  function load() {
    const qs = new URLSearchParams({ limit: '50' });
    if (game) qs.set('game', game);
    if (status) qs.set('status', status);
    void adminApi
      .plays(qs.toString())
      .then((r) => setRows(r.plays))
      .catch((e: Error) => setErr(e.message));
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <AdminPage title="Plays">
      <form
        className="admin-toolbar"
        onSubmit={(e) => {
          e.preventDefault();
          load();
        }}
      >
        <input placeholder="game id" value={game} onChange={(e) => setGame(e.target.value)} />
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
          <option value="">any status</option>
          <option value="started">started</option>
          <option value="completed">completed</option>
          <option value="failed">failed</option>
        </select>
        <button type="submit" className="encore-focus-ring">
          Filter
        </button>
      </form>
      {err && <p className="admin-page__error">{err}</p>}
      <table className="admin-table">
        <thead>
          <tr>
            <th>Game</th>
            <th>Email</th>
            <th>Mode</th>
            <th>Status</th>
            <th>When</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((p) => (
            <tr key={String(p.id)}>
              <td>{String(p.game_id)}</td>
              <td>{p.email ? String(p.email) : '-'}</td>
              <td>{String(p.mode)}</td>
              <td>{String(p.status)}</td>
              <td>{String(p.created_at).slice(0, 16)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </AdminPage>
  );
}
