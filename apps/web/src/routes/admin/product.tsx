import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminApi } from '../../lib/admin-api.js';
import {
  AdminBarChart,
  AdminFunnelChart,
  AdminLineChart,
  AdminPieChart,
  AdminRetentionHeatmap,
  type FunnelStep,
} from './charts/index.js';
import { AdminPage } from './shell.js';

type Tab = 'live' | 'acquisition' | 'funnels' | 'games' | 'retention' | 'people' | 'ops';

type TimeseriesDay = {
  day: string;
  events: number;
  visitors: number;
  pageViews: number;
  playStarts: number;
  playCompletes: number;
};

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
  const [timeseries, setTimeseries] = useState<TimeseriesDay[]>([]);
  const [opsMsg, setOpsMsg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void Promise.all([adminApi.productTimeseries(days), adminApi.productDigest(days)])
      .then(([ts, dig]) => {
        if (cancelled) return;
        setTimeseries(ts.days);
        setDigest(dig);
      })
      .catch((e: Error) => {
        if (!cancelled) setErr(e.message);
      });
    return () => {
      cancelled = true;
    };
  }, [days]);

  useEffect(() => {
    setErr(null);
    if (tab === 'live') {
      void adminApi
        .productEvents({ limit: 80, staff: includeStaff })
        .then((r) => setEvents(r.events))
        .catch((e: Error) => setErr(e.message));
      const id = window.setInterval(() => {
        void adminApi
          .productEvents({ limit: 80, staff: includeStaff })
          .then((r) => setEvents(r.events))
          .catch(() => undefined);
      }, 15_000);
      return () => window.clearInterval(id);
    }
    if (tab === 'acquisition') {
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
    }
    return undefined;
  }, [tab, days, includeStaff, q]);

  const eventNameCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of events) {
      const name = String(e.name ?? 'unknown');
      map.set(name, (map.get(name) ?? 0) + 1);
    }
    return [...map.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }, [events]);

  const funnelSteps = ((funnels?.steps as FunnelStep[]) ?? []).map((s) => ({
    name: String(s.name),
    events: Number(s.events ?? 0),
    visitors: Number(s.visitors ?? 0),
    conversionFromPrev: s.conversionFromPrev ?? null,
    conversionFromFirst: s.conversionFromFirst ?? null,
  }));

  const tabs: { id: Tab; label: string }[] = [
    { id: 'live', label: 'Live' },
    { id: 'acquisition', label: 'Acquisition' },
    { id: 'funnels', label: 'Funnels' },
    { id: 'games', label: 'Games' },
    { id: 'retention', label: 'Retention' },
    { id: 'people', label: 'People' },
    { id: 'ops', label: 'Ops' },
  ];

  const showOverview = tab !== 'live';

  return (
    <AdminPage title="Product analytics">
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

      {digest && (
        <>
          <div className="admin-kpi-grid">
            <div className="admin-kpi">
              <span>Unique visitors</span>
              <strong>{String(digest.uniqueVisitors ?? digest.visitors ?? 0)}</strong>
            </div>
            <div className="admin-kpi">
              <span>Engaged (played)</span>
              <strong>{String(digest.engagedVisitors ?? 0)}</strong>
            </div>
            <div className="admin-kpi">
              <span>Engagement</span>
              <strong>{`${Math.round(Number(digest.engagementRate ?? 0) * 100)}%`}</strong>
            </div>
            <div className="admin-kpi">
              <span>Bots blocked</span>
              <strong>{String(digest.botRejects ?? 0)}</strong>
            </div>
            <div className="admin-kpi">
              <span>Events</span>
              <strong>{String(digest.events ?? 0)}</strong>
            </div>
            <div className="admin-kpi">
              <span>Completions</span>
              <strong>{String(digest.completions ?? 0)}</strong>
            </div>
            <div className="admin-kpi">
              <span>Abandons</span>
              <strong>{String(digest.abandons ?? 0)}</strong>
            </div>
          </div>
          <p className="admin-shell__muted">
            Engagement = unique visitors with ≥1 play start in the last {days} days (staff
            excluded). Bots are dropped at ingest and never appear in the live feed.
          </p>
        </>
      )}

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

      {showOverview && (
        <div className="admin-chart-grid admin-chart-grid--wide">
          <AdminLineChart
            title="Traffic over time"
            caption={`Last ${days} days · staff excluded`}
            data={timeseries}
            xKey="day"
            area
            series={[
              { key: 'events', label: 'Events' },
              { key: 'visitors', label: 'Visitors' },
            ]}
          />
        </div>
      )}

      {tab === 'live' && (
        <>
          <div className="admin-chart-grid">
            <AdminBarChart
              title="Event mix (live feed)"
              caption="Counts in the latest loaded events"
              data={eventNameCounts}
              categoryKey="name"
              series={[{ key: 'count', label: 'Count' }]}
              layout="horizontal"
            />
          </div>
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
        </>
      )}

      {tab === 'acquisition' && acquisition && (
        <>
          <div className="admin-chart-grid">
            <AdminBarChart
              title="Top referrers"
              data={((acquisition.byReferrer as Record<string, unknown>[]) ?? []).map((r) => ({
                ...r,
                referrer: String(r.referrer ?? '').slice(0, 40),
              }))}
              categoryKey="referrer"
              series={[
                { key: 'views', label: 'Views' },
                { key: 'visitors', label: 'Visitors' },
              ]}
              layout="horizontal"
              maxRows={10}
            />
            <AdminBarChart
              title="Top countries"
              data={(acquisition.byGeo as Record<string, unknown>[]) ?? []}
              categoryKey="geo_country"
              series={[{ key: 'visitors', label: 'Visitors' }]}
              layout="horizontal"
              maxRows={10}
            />
            <AdminPieChart
              title="Device mix"
              data={(acquisition.byDevice as Record<string, unknown>[]) ?? []}
              nameKey="device_class"
              valueKey="visitors"
            />
            <AdminPieChart
              title="Share via"
              data={(acquisition.byVia as Record<string, unknown>[]) ?? []}
              nameKey="via"
              valueKey="views"
            />
          </div>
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
        <>
          <div className="admin-chart-grid admin-chart-grid--wide">
            <AdminFunnelChart
              title="Product funnel"
              caption={`Last ${days} days · visitor counts per step`}
              steps={funnelSteps}
            />
            <AdminLineChart
              title="Play funnel over time"
              caption="Starts vs completes by day"
              data={timeseries}
              xKey="day"
              series={[
                { key: 'playStarts', label: 'Starts' },
                { key: 'playCompletes', label: 'Completes' },
              ]}
            />
          </div>
          <SimpleTable
            rows={funnelSteps.map((s) => ({
              name: s.name,
              events: s.events,
              visitors: s.visitors,
              from_prev_pct: s.conversionFromPrev ?? '-',
              from_first_pct: s.conversionFromFirst ?? '-',
            }))}
            cols={['name', 'events', 'visitors', 'from_prev_pct', 'from_first_pct']}
          />
        </>
      )}

      {tab === 'games' && (
        <>
          <div className="admin-chart-grid">
            <AdminBarChart
              title="Events by game"
              data={games}
              categoryKey="game_id"
              series={[
                { key: 'events', label: 'Events' },
                { key: 'visitors', label: 'Visitors' },
              ]}
            />
          </div>
          <SimpleTable rows={games} cols={['game_id', 'name', 'events', 'visitors']} />
        </>
      )}

      {tab === 'retention' && (
        <>
          <div className="admin-chart-grid admin-chart-grid--wide">
            <AdminRetentionHeatmap
              title="Retention cohorts"
              caption="Visitors returning on day offset after first page.view"
              cohorts={retention}
            />
          </div>
          <SimpleTable rows={retention} cols={['cohort', 'day_offset', 'visitors']} />
        </>
      )}

      {tab === 'people' && (
        <>
          <label className="admin-toolbar">
            Search{' '}
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="email or visitor id"
            />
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
                  <td>{String(v.email ?? '-')}</td>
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
          <div className="admin-chart-grid admin-chart-grid--wide">
            <AdminLineChart
              title="Completions vs abandons proxy"
              caption="Play completes and total events (digest window)"
              data={timeseries}
              xKey="day"
              series={[
                { key: 'playCompletes', label: 'Completes' },
                { key: 'pageViews', label: 'Page views' },
              ]}
            />
          </div>
          {digest && (
            <ul className="admin-kpi-list">
              <li>
                Unique visitors ({days}d): {String(digest.uniqueVisitors ?? digest.visitors)}
              </li>
              <li>
                Engaged: {String(digest.engagedVisitors ?? 0)} (
                {Math.round(Number(digest.engagementRate ?? 0) * 100)}%)
              </li>
              <li>Events: {String(digest.events)}</li>
              <li>Completions: {String(digest.completions)}</li>
              <li>Abandons: {String(digest.abandons)}</li>
              <li>Bots blocked: {String(digest.botRejects ?? 0)}</li>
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
            <button
              type="button"
              className="encore-focus-ring"
              onClick={() => {
                void adminApi
                  .productEvents({ limit: 200, staff: includeStaff })
                  .then((r) => {
                    const csv = eventsToCsv(r.events);
                    const blob = new Blob([csv], { type: 'text/csv' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = 'encore-events.csv';
                    a.click();
                    URL.revokeObjectURL(url);
                    setOpsMsg(`Exported ${r.events.length} live events`);
                  })
                  .catch((e: Error) => setErr(e.message));
              }}
            >
              Export live CSV
            </button>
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
