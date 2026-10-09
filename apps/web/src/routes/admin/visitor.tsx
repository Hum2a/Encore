import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { adminApi } from '../../lib/admin-api.js';
import { AdminPage } from './shell.js';

export function AdminVisitor() {
  const { id = '' } = useParams();
  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [path, setPath] = useState<Record<string, unknown> | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    void adminApi
      .productVisitor(id)
      .then(setData)
      .catch((e: Error) => setErr(e.message));
  }, [id]);

  const visitor = (data?.visitor as Record<string, unknown>) ?? null;
  const devices = (data?.devices as Record<string, unknown>[]) ?? [];
  const events = (data?.events as Record<string, unknown>[]) ?? [];

  return (
    <AdminPage title="Visitor timeline">
      <Link to="/admin/product" className="admin-back">
        ← Product
      </Link>
      {err && <p className="admin-page__error">{err}</p>}
      {msg && <p className="admin-flash--ok">{msg}</p>}

      {visitor && (
        <>
          <header className="admin-user__hero">
            <div className="admin-user__identity">
              <p className="admin-user__name admin-mono">{String(visitor.id)}</p>
              <p className="admin-user__meta">
                First {formatRelative(String(visitor.firstSeenAt ?? ''))} · Last{' '}
                {formatRelative(String(visitor.lastSeenAt ?? ''))}
              </p>
            </div>
            <div className="admin-user__badges">
              {visitor.userId ? (
                <span className="admin-badge admin-badge--ok">Signed in</span>
              ) : (
                <span className="admin-badge">Guest</span>
              )}
              {visitor.isStaff ? (
                <span className="admin-badge admin-badge--warn">Staff</span>
              ) : null}
              {visitor.isReturning ? (
                <span className="admin-badge admin-badge--ok">Returning</span>
              ) : (
                <span className="admin-badge">New</span>
              )}
              {visitor.lastDeviceClass ? (
                <span className="admin-badge">{String(visitor.lastDeviceClass)}</span>
              ) : null}
            </div>
          </header>

          <div className="admin-kpi-grid admin-kpi-grid--compact">
            <div className="admin-kpi">
              <span>Visits</span>
              <strong>{String(visitor.visitCount ?? 0)}</strong>
            </div>
            <div className="admin-kpi">
              <span>Page views</span>
              <strong>{String(visitor.pageViewCount ?? 0)}</strong>
            </div>
            <div className="admin-kpi">
              <span>Events</span>
              <strong>{String(visitor.eventCount ?? 0)}</strong>
            </div>
            <div className="admin-kpi admin-kpi--ok">
              <span>Active time</span>
              <strong>{formatDuration(Number(visitor.totalActiveMs ?? 0))}</strong>
            </div>
          </div>

          <section className="admin-panel">
            <div className="admin-panel__header">
              <h2 className="admin-panel__title">Profile</h2>
              <p className="admin-panel__lede">
                Last-known device and network signals (hash only).
              </p>
            </div>
            <dl className="admin-dl admin-dl--compact">
              <dt>OS / browser</dt>
              <dd>{[visitor.lastOs, visitor.lastBrowser].filter(Boolean).join(' · ') || '-'}</dd>
              <dt>Language</dt>
              <dd>{String(visitor.lastLanguage ?? '-')}</dd>
              <dt>Screen</dt>
              <dd className="admin-mono">{String(visitor.lastScreen ?? '-')}</dd>
              <dt>Geo</dt>
              <dd>{String(visitor.lastGeoCountry ?? '-')}</dd>
              <dt>IP hash</dt>
              <dd className="admin-mono">
                {visitor.lastIpHash
                  ? `${String(visitor.lastIpHash).slice(0, 16)}…`
                  : '- (none in local/dev without CF)'}
              </dd>
              <dt>User</dt>
              <dd>
                {visitor.userId ? (
                  <Link to={`/admin/users/${String(visitor.userId)}`} className="encore-focus-ring">
                    {String(visitor.userId).slice(0, 8)}…
                  </Link>
                ) : (
                  'anon'
                )}
              </dd>
            </dl>
          </section>
        </>
      )}

      <div className="admin-toolbar">
        <button
          type="button"
          className="admin-btn encore-focus-ring"
          onClick={() =>
            void adminApi
              .productVisitorExport(id)
              .then((blob) => {
                const a = document.createElement('a');
                a.href = URL.createObjectURL(
                  new Blob([JSON.stringify(blob, null, 2)], { type: 'application/json' }),
                );
                a.download = `visitor-${id}.json`;
                a.click();
                setMsg('Export downloaded');
              })
              .catch((e: Error) => setErr(e.message))
          }
        >
          Export JSON
        </button>
        <button
          type="button"
          className="admin-btn admin-btn--danger encore-focus-ring"
          onClick={() => {
            if (!confirm('Delete all analytics for this visitor?')) return;
            void adminApi
              .productVisitorDelete(id)
              .then(() => setMsg('Deleted'))
              .catch((e: Error) => setErr(e.message));
          }}
        >
          Delete analytics
        </button>
      </div>

      {devices.length > 0 ? (
        <section className="admin-panel">
          <div className="admin-panel__header">
            <h2 className="admin-panel__title">Devices</h2>
            <p className="admin-panel__lede">UA hashes seen for this visitor.</p>
          </div>
          <table className="admin-table admin-table--flush">
            <thead>
              <tr>
                <th>Class</th>
                <th>OS</th>
                <th>Browser</th>
                <th>Screen</th>
                <th>Lang</th>
                <th>Last</th>
              </tr>
            </thead>
            <tbody>
              {devices.map((d) => (
                <tr key={String(d.id)}>
                  <td>
                    {d.deviceClass ? (
                      <span className="admin-badge">{String(d.deviceClass)}</span>
                    ) : (
                      '-'
                    )}
                  </td>
                  <td>{String(d.os ?? '-')}</td>
                  <td>{String(d.browser ?? '-')}</td>
                  <td className="admin-mono">{String(d.screen ?? '-')}</td>
                  <td>{String(d.language ?? '-')}</td>
                  <td>
                    <time dateTime={String(d.lastSeenAt ?? '')} title={String(d.lastSeenAt ?? '')}>
                      {formatRelative(String(d.lastSeenAt ?? ''))}
                    </time>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}

      {path && (
        <section className="admin-panel">
          <div className="admin-panel__header">
            <h2 className="admin-panel__title">Play path ({String(path.moveCount)} moves)</h2>
          </div>
          <pre className="admin-mono admin-pre">{JSON.stringify(path.cells, null, 0)}</pre>
        </section>
      )}

      <section className="admin-panel">
        <div className="admin-panel__header">
          <h2 className="admin-panel__title">Event stream</h2>
          <p className="admin-panel__lede">{events.length} recent events</p>
        </div>
        <table className="admin-table admin-table--flush">
          <thead>
            <tr>
              <th>When</th>
              <th>Event</th>
              <th>Path</th>
              <th>Device</th>
              <th>Props</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {events.map((e) => {
              const ts = String(e.ts ?? '');
              const playId = (e.props as { playId?: string } | null)?.playId;
              return (
                <tr key={String(e.id)}>
                  <td>
                    <time dateTime={ts} title={ts}>
                      {formatRelative(ts)}
                    </time>
                  </td>
                  <td>
                    <span className="admin-badge">{String(e.name)}</span>
                  </td>
                  <td className="admin-mono">{String(e.path ?? '')}</td>
                  <td>{String(e.deviceClass ?? '')}</td>
                  <td className="admin-mono">{JSON.stringify(e.props ?? {}).slice(0, 80)}</td>
                  <td>
                    {typeof playId === 'string' && (
                      <button
                        type="button"
                        className="admin-btn encore-focus-ring"
                        onClick={() =>
                          void adminApi
                            .productPlayPath(playId)
                            .then(setPath)
                            .catch((err: Error) => setErr(err.message))
                        }
                      >
                        Path
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </AdminPage>
  );
}

function formatRelative(iso: string): string {
  if (!iso) return '-';
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return iso;
  const diffSec = Math.round((Date.now() - t) / 1000);
  const abs = Math.abs(diffSec);
  const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  if (abs < 60) return rtf.format(-diffSec, 'second');
  if (abs < 3600) return rtf.format(-Math.round(diffSec / 60), 'minute');
  if (abs < 86_400) return rtf.format(-Math.round(diffSec / 3600), 'hour');
  if (abs < 86_400 * 30) return rtf.format(-Math.round(diffSec / 86_400), 'day');
  return rtf.format(-Math.round(diffSec / (86_400 * 30)), 'month');
}

function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '0s';
  const sec = Math.round(ms / 1000);
  if (sec < 60) return `${sec}s`;
  const min = Math.floor(sec / 60);
  const rem = sec % 60;
  if (min < 60) return rem ? `${min}m ${rem}s` : `${min}m`;
  const hr = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${hr}h ${m}m` : `${hr}h`;
}
