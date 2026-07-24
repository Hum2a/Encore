import { useEffect, useMemo, useState } from 'react';
import { adminApi } from '../../lib/admin-api.js';
import { AdminBarChart, AdminLineChart } from './charts/index.js';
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
  const playSeries = (data?.playSeries as Record<string, unknown>[]) ?? [];

  const signupSeries = useMemo(
    () =>
      signups.map((r) => ({
        day: String(r.day).slice(0, 10),
        n: Number(r.n ?? 0),
      })),
    [signups],
  );

  const playsByDay = useMemo(() => {
    const map = new Map<
      string,
      { day: string; completed: number; started: number; failed: number }
    >();
    for (const r of playSeries) {
      const day = String(r.day).slice(0, 10);
      const status = String(r.status ?? '');
      const n = Number(r.n ?? 0);
      const row = map.get(day) ?? { day, completed: 0, started: 0, failed: 0 };
      if (status === 'completed') row.completed += n;
      else if (status === 'failed') row.failed += n;
      else if (status === 'started') row.started += n;
      map.set(day, row);
    }
    return [...map.values()].sort((a, b) => a.day.localeCompare(b.day));
  }, [playSeries]);

  const gameTotals = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of byGame) {
      const id = String(r.game_id ?? '');
      map.set(id, (map.get(id) ?? 0) + Number(r.n ?? 0));
    }
    return [...map.entries()].map(([game_id, n]) => ({ game_id, n })).sort((a, b) => b.n - a.n);
  }, [byGame]);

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

      <div className="admin-chart-grid">
        <AdminLineChart
          title="Signups / day"
          caption={`Last ${days} days`}
          data={signupSeries}
          xKey="day"
          area
          series={[{ key: 'n', label: 'Signups' }]}
        />
        <AdminLineChart
          title="Plays by status / day"
          caption="From playSeries"
          data={playsByDay}
          xKey="day"
          series={[
            { key: 'started', label: 'Started' },
            { key: 'completed', label: 'Completed' },
            { key: 'failed', label: 'Failed' },
          ]}
        />
        <AdminBarChart
          title="Plays by game"
          data={gameTotals}
          categoryKey="game_id"
          series={[{ key: 'n', label: 'Plays' }]}
        />
      </div>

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
