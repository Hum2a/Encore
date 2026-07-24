import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { HealthCheckCatalogEntry, HealthCheckResult, HealthRunResponse } from '@encore/shared';
import { adminApi } from '../../lib/admin-api.js';
import { AdminPage } from './shell.js';

function statusBadgeClass(status: HealthCheckResult['status']): string {
  if (status === 'pass') return 'admin-badge admin-badge--ok';
  if (status === 'warn') return 'admin-badge admin-badge--warn';
  if (status === 'fail') return 'admin-badge admin-badge--fail';
  return 'admin-badge';
}

export function AdminDevtools() {
  const [catalog, setCatalog] = useState<HealthCheckCatalogEntry[]>([]);
  const [resultsById, setResultsById] = useState<Record<string, HealthCheckResult>>({});
  const [summary, setSummary] = useState<HealthRunResponse['summary'] | null>(null);
  const [ranAt, setRanAt] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [diag, setDiag] = useState<Record<string, unknown> | null>(null);
  const [smokeTo, setSmokeTo] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    void adminApi
      .healthCatalog()
      .then((r) => setCatalog(r.checks))
      .catch((e: Error) => setErr(e.message));
    void adminApi
      .diagnostics()
      .then(setDiag)
      .catch(() => undefined);
  }, []);

  async function runChecks(ids?: string[]) {
    const key = ids?.length === 1 ? ids[0]! : 'all';
    setBusy(key);
    setErr(null);
    setMsg(null);
    try {
      const report = await adminApi.runHealthChecks(ids);
      setRanAt(report.ranAt);
      setSummary(report.summary);
      setResultsById((prev) => {
        const next = ids?.length ? { ...prev } : {};
        for (const r of report.results) next[r.id] = r;
        return next;
      });
      setMsg(
        `Health: ${report.summary.pass} pass · ${report.summary.warn} warn · ${report.summary.fail} fail · ${report.summary.skip} skip`,
      );
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Health run failed');
    } finally {
      setBusy(null);
    }
  }

  return (
    <AdminPage title="Developer tools">
      <p className="admin-shell__muted">
        Non-destructive integration probes (developer). Each run is audit-logged, including
        production. Email smoke sends real mail - keep it under Actions.
      </p>

      {err && <p className="admin-page__error">{err}</p>}
      {msg && (
        <p className="admin-shell__muted" role="status">
          {msg}
        </p>
      )}

      <section className="admin-panel">
        <div className="admin-panel__header">
          <h2 className="admin-panel__title">Health checks</h2>
          <p className="admin-panel__lede">
            Run all or individual checks. Live probes hit Neon / Resend / Turnstile / Stripe / HIBP
            from this Worker.
          </p>
        </div>

        {summary && (
          <div className="admin-kpi-grid">
            <div className="admin-kpi">
              <span>Pass</span>
              <strong>{summary.pass}</strong>
            </div>
            <div className="admin-kpi">
              <span>Warn</span>
              <strong>{summary.warn}</strong>
            </div>
            <div className="admin-kpi">
              <span>Fail</span>
              <strong>{summary.fail}</strong>
            </div>
            <div className="admin-kpi">
              <span>Skip</span>
              <strong>{summary.skip}</strong>
            </div>
          </div>
        )}

        <div className="admin-toolbar">
          <button
            type="button"
            className="admin-btn admin-btn--primary encore-focus-ring"
            disabled={busy !== null || catalog.length === 0}
            onClick={() => void runChecks()}
          >
            {busy === 'all' ? 'Running…' : 'Run all'}
          </button>
          {ranAt && (
            <span className="admin-shell__muted">
              Last run {ranAt.slice(0, 19).replace('T', ' ')} UTC
            </span>
          )}
        </div>

        <table className="admin-table">
          <thead>
            <tr>
              <th>Check</th>
              <th>Status</th>
              <th>ms</th>
              <th>Detail</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {catalog.map((c) => {
              const r = resultsById[c.id];
              return (
                <tr key={c.id}>
                  <td>
                    <div>{c.label}</div>
                    <div className="admin-shell__muted">
                      <code>{c.id}</code>
                      {c.live ? ' · live' : ' · config'}
                    </div>
                  </td>
                  <td>
                    {r ? (
                      <span className={statusBadgeClass(r.status)}>{r.status}</span>
                    ) : (
                      <span className="admin-shell__muted">-</span>
                    )}
                  </td>
                  <td>{r ? r.ms : '-'}</td>
                  <td>{r?.detail ?? c.description}</td>
                  <td>
                    <button
                      type="button"
                      className="admin-btn encore-focus-ring"
                      disabled={busy !== null}
                      onClick={() => void runChecks([c.id])}
                    >
                      {busy === c.id ? '…' : 'Run'}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <section className="admin-panel">
        <div className="admin-panel__header">
          <h2 className="admin-panel__title">Actions</h2>
          <p className="admin-panel__lede">
            Side-effecting ops. Full email event log lives on{' '}
            <Link to="/admin/email">Email</Link>.
          </p>
        </div>
        <form
          className="admin-toolbar"
          onSubmit={(e) => {
            e.preventDefault();
            setBusy('smoke');
            setErr(null);
            setMsg(null);
            void adminApi
              .emailSmoke(smokeTo)
              .then((r) => {
                setMsg(`Email smoke: ${JSON.stringify(r.results)}`);
              })
              .catch((e2: Error) => setErr(e2.message))
              .finally(() => setBusy(null));
          }}
        >
          <label className="admin-field">
            <span className="admin-field__label">Smoke to</span>
            <input
              type="email"
              required
              placeholder="you@example.com"
              value={smokeTo}
              disabled={busy !== null}
              onChange={(e) => setSmokeTo(e.target.value)}
            />
          </label>
          <button
            type="submit"
            className="admin-btn encore-focus-ring"
            disabled={busy !== null}
          >
            {busy === 'smoke' ? 'Sending…' : 'Send email smoke'}
          </button>
        </form>
      </section>

      <section className="admin-panel">
        <details>
          <summary className="admin-panel__title">Raw diagnostics</summary>
          <p className="admin-panel__lede">Static snapshot from GET diagnostics (staff-readable).</p>
          {diag ? (
            <pre className="admin-pre">{JSON.stringify(diag, null, 2)}</pre>
          ) : (
            <p className="admin-shell__muted">Loading…</p>
          )}
        </details>
      </section>

      <p className="admin-shell__muted">
        Client cheat toggle remains <code>?devtools=1</code> on play pages - not staff RBAC. Full
        RLS suite: <code>npm run test:rls</code> in CI.
      </p>
    </AdminPage>
  );
}
