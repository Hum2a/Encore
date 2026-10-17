import { useEffect, useState } from 'react';
import { adminApi } from '../../lib/admin-api.js';
import { useAdminConfirm } from './admin-confirm.js';
import { AdminPage } from './shell.js';

export function AdminContent() {
  const [counts, setCounts] = useState<Record<string, unknown>[]>([]);
  const [entries, setEntries] = useState<Record<string, unknown>[]>([]);
  const [form, setForm] = useState({ gameId: 'stitch', date: '', difficulty: 'medium', seed: '' });
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const { ask, sheet } = useAdminConfirm();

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

      <section className="admin-panel">
        <div className="admin-panel__header">
          <h2 className="admin-panel__title">Puzzle pool</h2>
          <p className="admin-panel__lede">
            Ops leftover counts. Live dailies are seed-generated from <code>dailySeed</code> - see
            Dailies. Long generation stays CLI: <code>npm run pool:generate</code> /{' '}
            <code>stitch:catalogue</code>
          </p>
        </div>

        {counts.length === 0 ? (
          <p className="admin-empty">Pool is empty.</p>
        ) : (
          <div className="admin-tile-grid">
            {counts.map((c, i) => (
              <div key={i} className="admin-tile">
                <span className="admin-tile__label">{String(c.game_id)}</span>
                <strong className="admin-tile__value">{String(c.n)}</strong>
                <span className="admin-tile__meta">{String(c.difficulty)}</span>
              </div>
            ))}
          </div>
        )}

        <button
          type="button"
          className="admin-btn admin-btn--danger encore-focus-ring"
          onClick={() => {
            void ask({
              title: 'Wipe pool',
              body: 'Wipe entire puzzle pool? Developer only.',
              confirmLabel: 'Wipe pool',
              danger: true,
            }).then((ok) => {
              if (!ok) return;
              void adminApi
                .wipePool()
                .then(() => {
                  setMsg('Pool wiped');
                  reload();
                })
                .catch((e: Error) => setErr(e.message));
            });
          }}
        >
          Wipe pool (developer)
        </button>
      </section>

      <section className="admin-panel">
        <div className="admin-panel__header">
          <h2 className="admin-panel__title">Upsert daily index</h2>
          <p className="admin-panel__lede">
            Pin or override a daily seed for a game / date / difficulty.
          </p>
        </div>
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
            aria-label="Game id"
          />
          <input
            type="date"
            value={form.date}
            onChange={(e) => setForm({ ...form, date: e.target.value })}
            required
            aria-label="Date"
          />
          <select
            value={form.difficulty}
            onChange={(e) => setForm({ ...form, difficulty: e.target.value })}
            aria-label="Difficulty"
          >
            <option value="easy">easy</option>
            <option value="medium">medium</option>
            <option value="hard">hard</option>
          </select>
          <input
            placeholder="seed (optional)"
            value={form.seed}
            onChange={(e) => setForm({ ...form, seed: e.target.value })}
            aria-label="Seed"
          />
          <button type="submit" className="admin-btn admin-btn--primary encore-focus-ring">
            Save
          </button>
        </form>
      </section>

      <section className="admin-panel">
        <div className="admin-panel__header">
          <h2 className="admin-panel__title">Recent daily index</h2>
          <p className="admin-panel__lede">Latest indexed dailies across games.</p>
        </div>

        {entries.length === 0 ? (
          <p className="admin-empty">No daily index entries yet.</p>
        ) : (
          <ul className="admin-feed">
            {entries.map((e, i) => {
              const gameId = String(e.game_id);
              const seed = e.seed ? String(e.seed).slice(0, 16) : null;
              return (
                <li key={i} className="admin-feed__item">
                  <div className="admin-feed__avatar admin-feed__avatar--game" aria-hidden>
                    {gameId.slice(0, 3)}
                  </div>
                  <div className="admin-feed__main">
                    <p className="admin-feed__title">{gameId}</p>
                    <p className="admin-feed__meta">
                      <span>{String(e.date)}</span>
                      <span className="admin-feed__meta-sep" aria-hidden>
                        ·
                      </span>
                      <span>{String(e.difficulty)}</span>
                    </p>
                  </div>
                  <div className="admin-feed__side">
                    <span className="admin-mono">{seed ?? '-'}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      {sheet}
    </AdminPage>
  );
}
