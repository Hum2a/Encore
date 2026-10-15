import { useEffect, useMemo, useState } from 'react';
import { adminApi } from '../../lib/admin-api.js';
import { statusBadgeClass } from './admin-ui.js';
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
        <select value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="Days">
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

      <div className="admin-stack">
        <section className="admin-panel">
          <div className="admin-panel__header">
            <h2 className="admin-panel__title">Signups / day</h2>
            <p className="admin-panel__lede">Raw daily signup counts behind the chart.</p>
          </div>
          {signups.length === 0 ? (
            <p className="admin-empty">No signup rows for this window.</p>
          ) : (
            <div className="admin-tile-grid">
              {signups.map((r) => (
                <div key={String(r.day)} className="admin-tile">
                  <span className="admin-tile__label">{String(r.day).slice(0, 10)}</span>
                  <strong className="admin-tile__value">{String(r.n)}</strong>
                  <span className="admin-tile__meta">signups</span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="admin-panel">
          <div className="admin-panel__header">
            <h2 className="admin-panel__title">Plays by game / mode / difficulty / status</h2>
            <p className="admin-panel__lede">Breakdown rows for the selected window.</p>
          </div>
          {byGame.length === 0 ? (
            <p className="admin-empty">No play aggregates for this window.</p>
          ) : (
            <ul className="admin-feed">
              {byGame.map((r, i) => {
                const gameId = String(r.game_id);
                const status = String(r.status);
                return (
                  <li key={i} className="admin-feed__item">
                    <div className="admin-feed__avatar admin-feed__avatar--game" aria-hidden>
                      {gameId.slice(0, 3)}
                    </div>
                    <div className="admin-feed__main">
                      <p className="admin-feed__title">{gameId}</p>
                      <p className="admin-feed__meta">
                        <span>{String(r.mode)}</span>
                        <span className="admin-feed__meta-sep" aria-hidden>
                          ·
                        </span>
                        <span>{String(r.difficulty)}</span>
                      </p>
                    </div>
                    <div className="admin-feed__side">
                      <div className="admin-feed__badges">
                        <span className={statusBadgeClass(status)}>{status}</span>
                      </div>
                      <strong className="admin-tile__value" style={{ fontSize: '1.1rem' }}>
                        {String(r.n)}
                      </strong>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </AdminPage>
  );
}
