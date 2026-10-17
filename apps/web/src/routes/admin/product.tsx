import { useEffect, useMemo, useState, type ReactNode } from 'react';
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
import { useAdminConfirm } from './admin-confirm.js';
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

type KpiTone = 'ok' | 'warn' | 'danger' | undefined;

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
  const { ask, sheet } = useAdminConfirm();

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

  const visitorSpark = useMemo(() => timeseries.map((d) => Number(d.visitors ?? 0)), [timeseries]);
  const eventsSpark = useMemo(() => timeseries.map((d) => Number(d.events ?? 0)), [timeseries]);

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
  const engagementPct = Math.round(Number(digest?.engagementRate ?? 0) * 100);

  return (
    <AdminPage title="Product analytics">
      <div className="admin-toolbar">
        <label className="admin-field">
          <span className="admin-field__label">Days</span>
          <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
            {[7, 14, 30, 90].map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </label>
        {tab === 'live' && (
          <label className="admin-field admin-field--inline">
            <span className="admin-field__label">Live feed</span>
            <span className="admin-field__check">
              <input
                type="checkbox"
                checked={includeStaff}
                onChange={(e) => setIncludeStaff(e.target.checked)}
              />
              Show staff
            </span>
          </label>
        )}
      </div>
      {err && <p className="admin-page__error">{err}</p>}

      {digest && (
        <>
          <div className="admin-kpi-grid">
            <KpiCard
              label="Unique visitors"
              value={String(digest.uniqueVisitors ?? digest.visitors ?? 0)}
              spark={visitorSpark}
            />
            <KpiCard label="Engaged (played)" value={String(digest.engagedVisitors ?? 0)} />
            <KpiCard label="Engagement" value={`${engagementPct}%`} tone="ok" />
            <KpiCard label="Bots blocked" value={String(digest.botRejects ?? 0)} tone="warn" />
            <KpiCard label="Events" value={String(digest.events ?? 0)} spark={eventsSpark} />
            <KpiCard label="Completions" value={String(digest.completions ?? 0)} tone="ok" />
            <KpiCard label="Abandons" value={String(digest.abandons ?? 0)} tone="warn" />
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
          <section className="admin-panel">
            <div className="admin-panel__header">
              <h2 className="admin-panel__title">Live feed</h2>
              <p className="admin-panel__lede">
                Latest {events.length} events · refreshes every 15s
              </p>
            </div>
            {events.length === 0 ? (
              <p className="admin-empty">No events in the feed yet.</p>
            ) : (
              <ul className="admin-feed">
                {events.map((e) => {
                  const ts = String(e.ts ?? '');
                  const name = String(e.name ?? '');
                  const visitorId = String(e.visitorId ?? '');
                  return (
                    <li key={String(e.id)} className="admin-feed__item admin-feed__item--timeline">
                      <div className="admin-feed__avatar admin-feed__avatar--game" aria-hidden>
                        {name.slice(0, 3) || '?'}
                      </div>
                      <div className="admin-feed__main">
                        <p className="admin-feed__title admin-feed__badges">
                          <span className="admin-badge">{name || 'event'}</span>
                          {e.isStaff ? (
                            <span className="admin-badge admin-badge--warn">staff</span>
                          ) : null}
                        </p>
                        <p className="admin-feed__meta">
                          <time dateTime={ts} title={ts}>
                            {formatRelative(ts)}
                          </time>
                          {e.path ? (
                            <>
                              <span className="admin-feed__meta-sep" aria-hidden>
                                ·
                              </span>
                              <span className="admin-mono">{String(e.path)}</span>
                            </>
                          ) : null}
                          {e.geoCountry ? (
                            <>
                              <span className="admin-feed__meta-sep" aria-hidden>
                                ·
                              </span>
                              <span>{String(e.geoCountry)}</span>
                            </>
                          ) : null}
                        </p>
                      </div>
                      <div className="admin-feed__side">
                        <Link
                          to={`/admin/product/visitors/${visitorId}`}
                          className="admin-id-chip encore-focus-ring"
                        >
                          {visitorId.slice(0, 8)}
                        </Link>
                        {e.ipHash ? (
                          <span className="admin-mono">{String(e.ipHash).slice(0, 12)}</span>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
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
          <div className="admin-product-stack">
            <DataPanel title="Referrers" lede="Traffic sources by referrer host.">
              <SimpleTable
                rows={(acquisition.byReferrer as Record<string, unknown>[]) ?? []}
                cols={['referrer', 'views', 'visitors']}
              />
            </DataPanel>
            <DataPanel title="UTM" lede="Campaign attribution from UTM params.">
              <SimpleTable
                rows={(acquisition.byUtm as Record<string, unknown>[]) ?? []}
                cols={['utm_source', 'utm_medium', 'utm_campaign', 'views', 'visitors']}
              />
            </DataPanel>
            <DataPanel title="Geo" lede="Visitors by country.">
              <SimpleTable
                rows={(acquisition.byGeo as Record<string, unknown>[]) ?? []}
                cols={['geo_country', 'views', 'visitors']}
              />
            </DataPanel>
            <DataPanel title="Device" lede="Device class mix.">
              <SimpleTable
                rows={(acquisition.byDevice as Record<string, unknown>[]) ?? []}
                cols={['device_class', 'views', 'visitors']}
              />
            </DataPanel>
            <DataPanel title="Share via" lede="Share entry points.">
              <SimpleTable
                rows={(acquisition.byVia as Record<string, unknown>[]) ?? []}
                cols={['via', 'views', 'visitors']}
              />
            </DataPanel>
          </div>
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
          <DataPanel title="Funnel steps" lede="Conversion from previous and first step.">
            <SimpleTable
              rows={funnelSteps.map((s) => ({
                name: s.name,
                events: s.events,
                visitors: s.visitors,
                from_prev_pct: s.conversionFromPrev ?? '-',
                from_first_pct: s.conversionFromFirst ?? '-',
              }))}
              cols={['name', 'events', 'visitors', 'from_prev_pct', 'from_first_pct']}
              pctCols={['from_prev_pct', 'from_first_pct']}
            />
          </DataPanel>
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
          <DataPanel title="By game" lede="Event and visitor volume per game.">
            <SimpleTable rows={games} cols={['game_id', 'name', 'events', 'visitors']} />
          </DataPanel>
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
          <DataPanel title="Cohort table" lede="Raw cohort × day-offset visitor counts.">
            <SimpleTable rows={retention} cols={['cohort', 'day_offset', 'visitors']} />
          </DataPanel>
        </>
      )}

      {tab === 'people' && (
        <>
          <div className="admin-toolbar">
            <label className="admin-field admin-field--grow">
              <span className="admin-field__label">Search</span>
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="email or visitor id"
              />
            </label>
          </div>
          <section className="admin-panel">
            <div className="admin-panel__header">
              <h2 className="admin-panel__title">People</h2>
              <p className="admin-panel__lede">
                {visitors.length === 0
                  ? 'No visitors match this search.'
                  : `${visitors.length} visitor${visitors.length === 1 ? '' : 's'}`}
              </p>
            </div>
            {visitors.length === 0 ? (
              <p className="admin-empty">Try a different email or visitor id.</p>
            ) : (
              <ul className="admin-feed">
                {visitors.map((v) => {
                  const id = String(v.id);
                  const email = v.email != null && String(v.email) !== '' ? String(v.email) : null;
                  const last = String(v.lastSeenAt ?? '');
                  const device = v.lastDeviceClass != null ? String(v.lastDeviceClass) : null;
                  const visits = Number(v.visitCount ?? 0);
                  const geo = v.lastGeoCountry != null ? String(v.lastGeoCountry) : null;
                  const os = v.lastOs != null ? String(v.lastOs) : null;
                  const browser = v.lastBrowser != null ? String(v.lastBrowser) : null;
                  return (
                    <li key={id} className="admin-feed__item">
                      <div
                        className={`admin-feed__avatar${email ? '' : ' admin-feed__avatar--guest'}`}
                        aria-hidden
                      >
                        {(email ?? id).slice(0, 1).toUpperCase()}
                      </div>
                      <div className="admin-feed__main">
                        <p className="admin-feed__title">{email ?? 'Guest visitor'}</p>
                        <p className="admin-feed__meta">
                          <span className="admin-id-chip" title={id}>
                            {id.slice(0, 8)}
                          </span>
                          {device || os || browser ? (
                            <>
                              <span className="admin-feed__meta-sep" aria-hidden>
                                ·
                              </span>
                              <span>{[device, os, browser].filter(Boolean).join(' · ')}</span>
                            </>
                          ) : null}
                          {geo ? (
                            <>
                              <span className="admin-feed__meta-sep" aria-hidden>
                                ·
                              </span>
                              <span>{geo}</span>
                            </>
                          ) : null}
                          <span className="admin-feed__meta-sep" aria-hidden>
                            ·
                          </span>
                          <time dateTime={last} title={last}>
                            {formatRelative(last)}
                          </time>
                        </p>
                      </div>
                      <div className="admin-feed__side">
                        <div className="admin-feed__badges">
                          {email ? (
                            <span className="admin-badge admin-badge--ok">Signed in</span>
                          ) : (
                            <span className="admin-badge">Guest</span>
                          )}
                          {v.isStaff ? (
                            <span className="admin-badge admin-badge--warn">staff</span>
                          ) : null}
                          {device ? (
                            <span className={`admin-badge${deviceBadgeClass(device)}`}>
                              {device}
                            </span>
                          ) : null}
                          {visits > 0 ? <span className="admin-badge">{visits} visits</span> : null}
                        </div>
                        <div className="admin-feed__actions">
                          <Link
                            to={`/admin/product/visitors/${id}`}
                            className="admin-btn encore-focus-ring"
                          >
                            Timeline
                          </Link>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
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
            <section className="admin-panel">
              <div className="admin-panel__header">
                <h2 className="admin-panel__title">Ops health</h2>
                <p className="admin-panel__lede">
                  Digest window · last {days} days (errors included here only).
                </p>
              </div>
              <div className="admin-kpi-grid admin-kpi-grid--compact">
                <KpiCard
                  label={`Visitors (${days}d)`}
                  value={String(digest.uniqueVisitors ?? digest.visitors ?? 0)}
                />
                <KpiCard
                  label="Engaged"
                  value={`${String(digest.engagedVisitors ?? 0)} (${engagementPct}%)`}
                  tone="ok"
                />
                <KpiCard label="Events" value={String(digest.events ?? 0)} />
                <KpiCard label="Completions" value={String(digest.completions ?? 0)} tone="ok" />
                <KpiCard label="Abandons" value={String(digest.abandons ?? 0)} tone="warn" />
                <KpiCard label="Bots blocked" value={String(digest.botRejects ?? 0)} tone="warn" />
                <KpiCard label="Errors" value={String(digest.errors ?? 0)} tone="danger" />
              </div>
            </section>
          )}
          <section className="admin-panel">
            <div className="admin-panel__header">
              <h2 className="admin-panel__title">Maintenance</h2>
              <p className="admin-panel__lede">
                Rollups, cleanup, orphan visitor purge (≤1 event, unclaimed), and CSV export.
              </p>
            </div>
            <div className="admin-toolbar">
              <button
                type="button"
                className="admin-btn admin-btn--primary encore-focus-ring"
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
                className="admin-btn encore-focus-ring"
                onClick={() =>
                  void adminApi
                    .productCleanup({ dryRun: true, olderThanDays: 1, orphans: true })
                    .then((r) =>
                      setOpsMsg(`Cleanup dry-run: ${JSON.stringify(r.wouldDelete ?? r)}`),
                    )
                    .catch((e: Error) => setErr(e.message))
                }
              >
                Cleanup dry-run
              </button>
              <button
                type="button"
                className="admin-btn admin-btn--danger encore-focus-ring"
                onClick={() => {
                  void ask({
                    title: 'Delete orphan visitors',
                    body: 'Delete unclaimed orphan visitors (1 event or fewer, last seen at least 1 day ago)? Dry-run first if unsure.',
                    confirmLabel: 'Delete orphans',
                    danger: true,
                  }).then((ok) => {
                    if (!ok) return;
                    void adminApi
                      .productCleanup({ dryRun: false, olderThanDays: 1, orphans: true })
                      .then((r) => setOpsMsg(`Cleanup done: ${JSON.stringify(r.deleted ?? r)}`))
                      .catch((e: Error) => setErr(e.message));
                  });
                }}
              >
                Purge orphan visitors
              </button>
              <button
                type="button"
                className="admin-btn encore-focus-ring"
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
            {opsMsg ? (
              <p className="admin-flash--ok" role="status">
                {opsMsg}
              </p>
            ) : null}
          </section>
        </>
      )}
      {sheet}
    </AdminPage>
  );
}

function KpiCard({
  label,
  value,
  tone,
  spark,
}: {
  label: string;
  value: string;
  tone?: KpiTone;
  spark?: number[];
}) {
  const toneClass = tone ? ` admin-kpi--${tone}` : '';
  return (
    <div className={`admin-kpi${toneClass}`}>
      <span>{label}</span>
      <strong>{value}</strong>
      {spark && spark.length > 1 ? <Sparkline values={spark} /> : null}
    </div>
  );
}

function Sparkline({ values }: { values: number[] }) {
  const w = 72;
  const h = 22;
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const span = Math.max(max - min, 1);
  const pts = values
    .map((v, i) => {
      const x = values.length === 1 ? 0 : (i / (values.length - 1)) * w;
      const y = h - ((v - min) / span) * (h - 2) - 1;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  return (
    <svg
      className="admin-kpi__spark"
      viewBox={`0 0 ${w} ${h}`}
      width={w}
      height={h}
      aria-hidden="true"
    >
      <polyline fill="none" stroke="currentColor" strokeWidth="1.5" points={pts} />
    </svg>
  );
}

function DataPanel({
  title,
  lede,
  children,
}: {
  title: string;
  lede?: string;
  children: ReactNode;
}) {
  return (
    <section className="admin-panel">
      <div className="admin-panel__header">
        <h2 className="admin-panel__title">{title}</h2>
        {lede ? <p className="admin-panel__lede">{lede}</p> : null}
      </div>
      {children}
    </section>
  );
}

function SimpleTable({
  rows,
  cols,
  pctCols = [],
}: {
  rows: Record<string, unknown>[];
  cols: string[];
  pctCols?: string[];
}) {
  if (rows.length === 0) {
    return <p className="admin-empty">No rows.</p>;
  }
  return (
    <>
      <p className="admin-count">{rows.length} rows</p>
      <table className="admin-table admin-table--flush admin-table--sticky">
        <thead>
          <tr>
            {cols.map((c) => (
              <th key={c}>{humanizeCol(c)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {cols.map((c) => {
                const raw = r[c];
                if (pctCols.includes(c)) {
                  if (raw === '-' || raw == null || raw === '') {
                    return <td key={c}>-</td>;
                  }
                  const n = typeof raw === 'number' ? raw : Number(raw);
                  if (Number.isFinite(n)) {
                    // API returns percent already (e.g. 45.5), not a 0-1 fraction.
                    const pct = Math.round(n);
                    const tone =
                      pct >= 50
                        ? 'admin-badge--ok'
                        : pct >= 20
                          ? 'admin-badge--warn'
                          : 'admin-badge--fail';
                    return (
                      <td key={c}>
                        <span className={`admin-badge ${tone}`}>{pct}%</span>
                      </td>
                    );
                  }
                }
                return <td key={c}>{String(raw ?? '')}</td>;
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

function humanizeCol(key: string): string {
  const map: Record<string, string> = {
    referrer: 'Referrer',
    views: 'Views',
    visitors: 'Visitors',
    utm_source: 'Source',
    utm_medium: 'Medium',
    utm_campaign: 'Campaign',
    geo_country: 'Country',
    device_class: 'Device',
    via: 'Via',
    name: 'Name',
    events: 'Events',
    from_prev_pct: 'From prev',
    from_first_pct: 'From first',
    game_id: 'Game',
    cohort: 'Cohort',
    day_offset: 'Day offset',
  };
  return map[key] ?? key.replaceAll('_', ' ');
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

function deviceBadgeClass(device: string): string {
  if (device === 'mobile') return ' admin-badge--warn';
  if (device === 'desktop') return ' admin-badge--ok';
  return '';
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
