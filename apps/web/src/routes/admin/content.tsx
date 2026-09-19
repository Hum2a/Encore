import { useEffect, useState } from 'react';
import { adminApi } from '../../lib/admin-api.js';
import { AdminPage } from './shell.js';

export function AdminContent() {
  const [counts, setCounts] = useState<Record<string, unknown>[]>([]);
  const [entries, setEntries] = useState<Record<string, unknown>[]>([]);
  const [form, setForm] = useState({ gameId: 'stitch', date: '', difficulty: 'medium', seed: '' });
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  function reload() {
    void adminApi
      .pool()
      .then((r) => setCounts(r.counts))
      .catch((e: Error) => setErr(e.message));
    void adminApi
      .daily()
      .then((r) => setEntries(r.entries))
      .catch((e: Error) => setErr(e.message));
  }

  useEffect(() => {
    reload();
  }, []);

  return (
    <AdminPage title="Content">
      {err && <p className="admin-page__error">{err}</p>}
      {msg && (
        <p className="admin-shell__muted" role="status">
          {msg}
        </p>
      )}
      <h2>Puzzle pool</h2>
      <table className="admin-table">
        <thead>
          <tr>
            <th>Game</th>
            <th>Difficulty</th>
            <th>Count</th>
          </tr>
        </thead>
        <tbody>
          {counts.map((c, i) => (
            <tr key={i}>
              <td>{String(c.game_id)}</td>
              <td>{String(c.difficulty)}</td>
              <td>{String(c.n)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="admin-shell__muted">
        Puzzle pool is ops leftover. Live dailies (including Weave) are seed-generated from{' '}
        <code>dailySeed</code> - see Dailies. Long generation stays CLI:{' '}
        <code>npm run pool:generate</code> / <code>stitch:catalogue</code>
      </p>
      <button
        type="button"
        className="encore-focus-ring"
        onClick={() => {
          if (!window.confirm('Wipe entire puzzle pool? Developer only.')) return;
          void adminApi
            .wipePool()
            .then(() => {
              setMsg('Pool wiped');
              reload();
            })
            .catch((e: Error) => setErr(e.message));
        }}
      >
        Wipe pool (developer)
      </button>

      <h2>Upsert daily index</h2>
      <form
        className="admin-toolbar"
        onSubmit={(e) => {
          e.preventDefault();
          void adminApi
            .upsertDaily(form)
            .then(() => {
              setMsg('Daily upserted');
              reload();
            })
            .catch((err2: Error) => setErr(err2.message));
        }}
      >
        <input
          placeholder="gameId"
          value={form.gameId}
          onChange={(e) => setForm({ ...form, gameId: e.target.value })}
          required
        />
        <input
          type="date"
          value={form.date}
          onChange={(e) => setForm({ ...form, date: e.target.value })}
          required
        />
        <select
          value={form.difficulty}
          onChange={(e) => setForm({ ...form, difficulty: e.target.value })}
        >
          <option value="easy">easy</option>
          <option value="medium">medium</option>
          <option value="hard">hard</option>
        </select>
        <input
          placeholder="seed (optional)"
          value={form.seed}
          onChange={(e) => setForm({ ...form, seed: e.target.value })}
        />
        <button type="submit" className="encore-focus-ring">
          Save
        </button>
      </form>

      <h2>Recent daily index</h2>
      <table className="admin-table">
        <thead>
          <tr>
            <th>Game</th>
            <th>Date</th>
            <th>Diff</th>
            <th>Seed</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((e, i) => (
            <tr key={i}>
              <td>{String(e.game_id)}</td>
              <td>{String(e.date)}</td>
              <td>{String(e.difficulty)}</td>
              <td className="admin-mono">{e.seed ? String(e.seed).slice(0, 16) : '-'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </AdminPage>
  );
}
