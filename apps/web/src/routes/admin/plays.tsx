import { useEffect, useMemo, useState } from 'react';
import { adminApi } from '../../lib/admin-api.js';
import { playMatchesFilters } from './admin-day.js';
import { formatWhen, statusBadgeClass } from './admin-ui.js';
import { AdminPage } from './shell.js';

export function AdminPlays() {
  const [game, setGame] = useState('');
  const [status, setStatus] = useState('');
  const [day, setDay] = useState('');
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

  const shown = useMemo(
    () => rows.filter((p) => playMatchesFilters(p, { game, day, outcome: status })),
    [rows, game, day, status],
  );

  return (
    <AdminPage title="Plays">
      <p className="admin-shell__muted">
        Recent play attempts. Game and outcome reload this page from the server. Day filters the
        rows already loaded.
      </p>
      <form
        className="admin-toolbar"
        onSubmit={(e) => {
          e.preventDefault();
          load();
        }}
      >
        <input
          placeholder="game id"
          value={game}
          onChange={(e) => setGame(e.target.value)}
          aria-label="Game"
        />
        <input type="date" value={day} onChange={(e) => setDay(e.target.value)} aria-label="Day" />
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Outcome">
          <option value="">any outcome</option>
          <option value="started">started</option>
          <option value="completed">completed</option>
          <option value="failed">failed</option>
        </select>
        <button type="submit" className="admin-btn encore-focus-ring">
          Filter
        </button>
      </form>
      {err && <p className="admin-page__error">{err}</p>}
      <p className="admin-count">{shown.length} plays</p>

      {shown.length === 0 ? (
        <p className="admin-empty">No plays match these filters.</p>
      ) : (
        <ul className="admin-feed">
          {shown.map((p) => {
            const gameId = String(p.game_id);
            const playStatus = String(p.status);
            const mode = String(p.mode);
            const email = p.email ? String(p.email) : 'guest';

            return (
              <li key={String(p.id)} className="admin-feed__item">
                <div className="admin-feed__avatar admin-feed__avatar--game" aria-hidden>
                  {gameId.slice(0, 3)}
                </div>
                <div className="admin-feed__main">
                  <p className="admin-feed__title">{gameId}</p>
                  <p className="admin-feed__meta">
                    <span>{email}</span>
                    <span className="admin-feed__meta-sep" aria-hidden>
                      ·
                    </span>
                    <span>{mode}</span>
                    <span className="admin-feed__meta-sep" aria-hidden>
                      ·
                    </span>
                    <span>{formatWhen(p.created_at, 16)}</span>
                  </p>
                </div>
                <div className="admin-feed__side">
                  <div className="admin-feed__badges">
                    <span className={statusBadgeClass(playStatus)}>{playStatus}</span>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </AdminPage>
  );
}
