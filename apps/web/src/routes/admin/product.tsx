import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminApi } from '../../lib/admin-api.js';
import { AdminPage } from './shell.js';

type Tab = 'live' | 'acquisition' | 'funnels' | 'games' | 'retention' | 'people' | 'ops';

export function AdminProduct() {
  const [tab, setTab] = useState<Tab>('live');
  const [days, setDays] = useState(14);
  const [includeStaff, setIncludeStaff] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [events, setEvents] = useState<Record<string, unknown>[]>([]);
  const [acquisition, setAcquisition] = useState<Record<string, unknown> | null>(null);
  const [funnels, setFunnels] = useState<Record<string, unknown> | null>(null);
  const [games, setGames] = useState<Record<string, unknown>[]>([]);
  const [retention, setRetention] = useState<Record<string, unknown>[]>([]);
  const [visitors, setVisitors] = useState<Record<string, unknown>[]>([]);
  const [q, setQ] = useState('');
  const [digest, setDigest] = useState<Record<string, unknown> | null>(null);
  const [opsMsg, setOpsMsg] = useState<string | null>(null);

  useEffect(() => {
    setErr(null);
    if (tab === 'live') {
      void adminApi
        .productEvents({ limit: 80, staff: includeStaff })
        .then((r) => setEvents(r.events))
        .catch((e: Error) => setErr(e.message));
    } else if (tab === 'acquisition') {
      void adminApi
        .productAcquisition(days)
        .then(setAcquisition)
        .catch((e: Error) => setErr(e.message));
    } else if (tab === 'funnels') {
      void adminApi
        .productFunnels(days)
        .then(setFunnels)
        .catch((e: Error) => setErr(e.message));
    } else if (tab === 'games') {
      void adminApi
        .productGames(days)
        .then((r) => setGames(r.byGame))
        .catch((e: Error) => setErr(e.message));
    } else if (tab === 'retention') {
      void adminApi
        .productRetention(Math.max(days, 21))
        .then((r) => setRetention(r.cohorts))
        .catch((e: Error) => setErr(e.message));
    } else if (tab === 'people') {
      void adminApi
        .productVisitors(q)
        .then((r) => setVisitors(r.visitors))
        .catch((e: Error) => setErr(e.message));
    } else if (tab === 'ops') {
      void adminApi
        .productDigest(7)
        .then(setDigest)
        .catch((e: Error) => setErr(e.message));
    }
  }, [tab, days, includeStaff, q]);

  const tabs: { id: Tab; label: string }[] = [
    { id: 'live', label: 'Live' },
    { id: 'acquisition', label: 'Acquisition' },
    { id: 'funnels', label: 'Funnels' },
    { id: 'games', label: 'Games' },
    { id: 'retention', label: 'Retention' },
    { id: 'people', label: 'People' },
    { id: 'ops', label: 'Ops' },
  ];

  return (
    <AdminPage title="Product analytics">
      <div className="admin-product-tabs" role="tablist">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            className={`admin-chip${tab === t.id ? ' admin-chip--active' : ''}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="admin-toolbar">
        <label>
          Days{' '}
          <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
            {[7, 14, 30, 90].map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </label>
        {tab === 'live' && (
          <label>
            <input
              type="checkbox"
              checked={includeStaff}
              onChange={(e) => setIncludeStaff(e.target.checked)}
            />{' '}
            Show staff
          </label>
        )}
      </div>
      {err && <p className="admin-page__error">{err}</p>}

      {tab === 'live' && (
        <table className="admin-table">
          <thead>
            <tr>
              <th>When</th>
              <th>Event</th>
              <th>Path</th>
              <th>Geo</th>
              <th>Visitor</th>
              <th>IP hash</th>
            </tr>
          </thead>
          <tbody>
            {events.map((e) => (
              <tr key={String(e.id)}>
                <td>{String(e.ts)}</td>
                <td>
                  {String(e.name)}
                  {e.isStaff ? ' · staff' : ''}
                </td>
                <td>{String(e.path ?? '')}</td>
                <td>{String(e.geoCountry ?? '')}</td>
                <td>
                  <Link to={`/admin/product/visitors/${String(e.visitorId)}`}>
                    {String(e.visitorId).slice(0, 8)}
                  </Link>
                </td>
                <td className="admin-mono">{String(e.ipHash ?? '').slice(0, 12)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {tab === 'acquisition' && acquisition && (
        <>
          <h2>Referrers</h2>
          <SimpleTable
            rows={(acquisition.byReferrer as Record<string, unknown>[]) ?? []}
            cols={['referrer', 'views', 'visitors']}
          />
          <h2>UTM</h2>
          <SimpleTable
            rows={(acquisition.byUtm as Record<string, unknown>[]) ?? []}
            cols={['utm_source', 'utm_medium', 'utm_campaign', 'views', 'visitors']}
          />
          <h2>Geo</h2>
          <SimpleTable
            rows={(acquisition.byGeo as Record<string, unknown>[]) ?? []}
            cols={['geo_country', 'views', 'visitors']}
          />
          <h2>Device</h2>
          <SimpleTable
            rows={(acquisition.byDevice as Record<string, unknown>[]) ?? []}
            cols={['device_class', 'views', 'visitors']}
          />
          <h2>Share via</h2>
          <SimpleTable
            rows={(acquisition.byVia as Record<string, unknown>[]) ?? []}
            cols={['via', 'views', 'visitors']}
          />
        </>
      )}

      {tab === 'funnels' && funnels && (
        <SimpleTable
          rows={(funnels.steps as Record<string, unknown>[]) ?? []}
          cols={['name', 'events', 'visitors']}
        />
      )}

      {tab === 'games' && (
        <SimpleTable rows={games} cols={['game_id', 'name', 'events', 'visitors']} />
      )}

      {tab === 'retention' && (
        <SimpleTable rows={retention} cols={['cohort', 'day_offset', 'visitors']} />
      )}

      {tab === 'people' && (
        <>
          <label className="admin-toolbar">
            Search{' '}
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="email or visitor id" />
          </label>
          <table className="admin-table">
            <thead>
              <tr>
                <th>Visitor</th>
                <th>Email</th>
                <th>First</th>
                <th>Last</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {visitors.map((v) => (
                <tr key={String(v.id)}>
                  <td className="admin-mono">{String(v.id).slice(0, 8)}</td>
                  <td>{String(v.email ?? '—')}</td>
                  <td>{String(v.firstSeenAt)}</td>
                  <td>{String(v.lastSeenAt)}</td>
                  <td>
                    <Link to={`/admin/product/visitors/${String(v.id)}`}>Timeline</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      {tab === 'ops' && (
        <>
          {digest && (
            <ul className="admin-kpi-list">
              <li>Visitors (7d): {String(digest.visitors)}</li>
              <li>Events: {String(digest.events)}</li>
              <li>Completions: {String(digest.completions)}</li>
              <li>Abandons: {String(digest.abandons)}</li>
              <li>Errors: {String(digest.errors)}</li>
            </ul>
          )}
          <div className="admin-toolbar">
            <button
              type="button"
              className="encore-focus-ring"
              onClick={() =>
                void adminApi
                  .productRollups()
                  .then((r) => setOpsMsg(`Rollups recomputed for ${r.day}`))
                  .catch((e: Error) => setErr(e.message))
              }
            >
              Recompute rollups
            </button>
            <button
              type="button"
              className="encore-focus-ring"
              onClick={() =>
                void adminApi
                  .productCleanup({ dryRun: true })
                  .then((r) => setOpsMsg(`Cleanup dry-run: ${JSON.stringify(r.wouldDelete ?? r)}`))
                  .catch((e: Error) => setErr(e.message))
              }
            >
              Cleanup dry-run
            </button>
            <a
              className="admin-shell__link"
              href={`data:text/csv,${encodeURIComponent(eventsToCsv(events))}`}
              download="encore-events.csv"
            >
              Export current live CSV
            </a>
          </div>
          {opsMsg && <p className="admin-shell__muted">{opsMsg}</p>}
        </>
      )}
    </AdminPage>
  );
}

function SimpleTable({ rows, cols }: { rows: Record<string, unknown>[]; cols: string[] }) {
  return (
    <table className="admin-table">
      <thead>
        <tr>
          {cols.map((c) => (
            <th key={c}>{c}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i}>
            {cols.map((c) => (
              <td key={c}>{String(r[c] ?? '')}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function eventsToCsv(events: Record<string, unknown>[]): string {
  const header = 'ts,name,path,geo,visitorId,ipHash';
  const lines = events.map((e) =>
    [e.ts, e.name, e.path, e.geoCountry, e.visitorId, e.ipHash]
      .map((v) => `"${String(v ?? '').replaceAll('"', '""')}"`)
      .join(','),
  );
  return [header, ...lines].join('\n');
}
