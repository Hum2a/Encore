import { decodePlayPath } from '@encore/analytics';
import type { Pool } from '@neondatabase/serverless';
import { withAdminDb, type QueryFn } from '../db/client.js';

function num(v: unknown): number {
  return typeof v === 'number' ? v : Number(v ?? 0);
}

export async function listAnalyticsEvents(
  pool: Pool,
  opts: {
    limit: number;
    name?: string;
    visitorId?: string;
    userId?: string;
    includeStaff: boolean;
  },
) {
  return withAdminDb(pool, async (q) => {
    const clauses = ['TRUE'];
    const params: unknown[] = [];
    if (!opts.includeStaff) {
      clauses.push('e.is_staff = false');
    }
    if (opts.name) {
      params.push(opts.name);
      clauses.push(`e.name = $${params.length}`);
    }
    if (opts.visitorId) {
      params.push(opts.visitorId);
      clauses.push(`e.visitor_id = $${params.length}::uuid`);
    }
    if (opts.userId) {
      params.push(opts.userId);
      clauses.push(`e.user_id = $${params.length}::uuid`);
    }
    params.push(opts.limit);
    const { rows } = await q(
      `SELECT e.id, e.client_event_id, e.visitor_id, e.session_id, e.user_id, e.name, e.ts,
              e.path, e.referrer, e.utm_source, e.utm_medium, e.utm_campaign, e.via,
              e.geo_country, e.device_class, e.is_staff, e.ip_hash, e.props
       FROM analytics_events e
       WHERE ${clauses.join(' AND ')}
       ORDER BY e.ts DESC
       LIMIT $${params.length}`,
      params,
    );
    return {
      events: rows.map((r) => ({
        id: r.id,
        clientEventId: r.client_event_id,
        visitorId: r.visitor_id,
        sessionId: r.session_id,
        userId: r.user_id,
        name: r.name,
        ts: r.ts,
        path: r.path,
        referrer: r.referrer,
        utmSource: r.utm_source,
        utmMedium: r.utm_medium,
        utmCampaign: r.utm_campaign,
        via: r.via,
        geoCountry: r.geo_country,
        deviceClass: r.device_class,
        isStaff: r.is_staff,
        ipHash: r.ip_hash,
        props: r.props,
      })),
    };
  });
}

export async function getAcquisitionBreakdown(pool: Pool, days: number) {
  return withAdminDb(pool, async (q) => {
    const { rows: byRef } = await q(
      `SELECT COALESCE(NULLIF(referrer, ''), '(direct)') AS referrer, COUNT(*)::int AS views,
              COUNT(DISTINCT visitor_id)::int AS visitors
       FROM analytics_events
       WHERE name = 'page.view' AND ts > now() - ($1::text || ' days')::interval AND is_staff = false
       GROUP BY 1 ORDER BY views DESC LIMIT 25`,
      [String(days)],
    );
    const { rows: byUtm } = await q(
      `SELECT COALESCE(utm_source, '(none)') AS utm_source,
              COALESCE(utm_medium, '(none)') AS utm_medium,
              COALESCE(utm_campaign, '(none)') AS utm_campaign,
              COUNT(*)::int AS views,
              COUNT(DISTINCT visitor_id)::int AS visitors
       FROM analytics_events
       WHERE name = 'page.view' AND ts > now() - ($1::text || ' days')::interval AND is_staff = false
       GROUP BY 1,2,3 ORDER BY views DESC LIMIT 25`,
      [String(days)],
    );
    const { rows: byGeo } = await q(
      `SELECT COALESCE(geo_country, '??') AS geo_country, COUNT(*)::int AS views,
              COUNT(DISTINCT visitor_id)::int AS visitors
       FROM analytics_events
       WHERE name = 'page.view' AND ts > now() - ($1::text || ' days')::interval AND is_staff = false
       GROUP BY 1 ORDER BY views DESC LIMIT 40`,
      [String(days)],
    );
    const { rows: byDevice } = await q(
      `SELECT COALESCE(device_class, 'unknown') AS device_class, COUNT(*)::int AS views,
              COUNT(DISTINCT visitor_id)::int AS visitors
       FROM analytics_events
       WHERE name = 'page.view' AND ts > now() - ($1::text || ' days')::interval AND is_staff = false
       GROUP BY 1 ORDER BY views DESC`,
      [String(days)],
    );
    const { rows: viaRows } = await q(
      `SELECT COALESCE(via, '(none)') AS via, COUNT(*)::int AS views,
              COUNT(DISTINCT visitor_id)::int AS visitors
       FROM analytics_events
       WHERE name = 'page.view' AND ts > now() - ($1::text || ' days')::interval AND is_staff = false
       GROUP BY 1 ORDER BY views DESC LIMIT 25`,
      [String(days)],
    );
    return {
      byReferrer: byRef,
      byUtm,
      byGeo,
      byDevice,
      byVia: viaRows,
    };
  });
}

export async function getProductFunnels(pool: Pool, days: number) {
  return withAdminDb(pool, async (q) => {
    const names = [
      'page.view',
      'play.start',
      'play.complete',
      'auth.signup',
      'auth.verify_ok',
      'auth.signin',
      'auth.claim',
    ];
    const { rows } = await q(
      `SELECT name, COUNT(*)::int AS events, COUNT(DISTINCT visitor_id)::int AS visitors
       FROM analytics_events
       WHERE name = ANY($1::text[])
         AND ts > now() - ($2::text || ' days')::interval
         AND is_staff = false
       GROUP BY name`,
      [names, String(days)],
    );
    const map = Object.fromEntries(rows.map((r) => [String(r.name), r]));
    const steps = names.map((name) => ({
      name,
      events: num(map[name]?.events),
      visitors: num(map[name]?.visitors),
    }));
    const firstVisitors = steps[0]?.visitors ?? 0;
    return {
      days,
      steps: steps.map((step, i) => {
        const prev = i === 0 ? null : steps[i - 1]!.visitors;
        return {
          ...step,
          conversionFromPrev:
            prev === null || prev === 0 ? null : Math.round((step.visitors / prev) * 1000) / 10,
          conversionFromFirst:
            firstVisitors === 0 ? null : Math.round((step.visitors / firstVisitors) * 1000) / 10,
        };
      }),
    };
  });
}

/** Day-bucketed product event series for admin charts. */
export async function getProductTimeseries(pool: Pool, days: number) {
  return withAdminDb(pool, async (q) => {
    const windowDays = Math.min(Math.max(days, 1), 90);
    const { rows } = await q(
      `SELECT (ts AT TIME ZONE 'UTC')::date AS day,
              COUNT(*)::int AS events,
              COUNT(DISTINCT visitor_id)::int AS visitors,
              COUNT(*) FILTER (WHERE name = 'page.view')::int AS page_views,
              COUNT(*) FILTER (WHERE name = 'play.start')::int AS play_starts,
              COUNT(*) FILTER (WHERE name = 'play.complete')::int AS play_completes
       FROM analytics_events
       WHERE ts > now() - ($1::text || ' days')::interval
         AND is_staff = false
       GROUP BY 1
       ORDER BY 1 ASC`,
      [String(windowDays)],
    );

    const byDay = new Map(
      rows.map((r) => [
        String(r.day).slice(0, 10),
        {
          day: String(r.day).slice(0, 10),
          events: num(r.events),
          visitors: num(r.visitors),
          pageViews: num(r.page_views),
          playStarts: num(r.play_starts),
          playCompletes: num(r.play_completes),
        },
      ]),
    );

    const out: {
      day: string;
      events: number;
      visitors: number;
      pageViews: number;
      playStarts: number;
      playCompletes: number;
    }[] = [];
    const end = new Date();
    end.setUTCHours(0, 0, 0, 0);
    for (let i = windowDays - 1; i >= 0; i--) {
      const d = new Date(end);
      d.setUTCDate(end.getUTCDate() - i);
      const key = d.toISOString().slice(0, 10);
      out.push(
        byDay.get(key) ?? {
          day: key,
          events: 0,
          visitors: 0,
          pageViews: 0,
          playStarts: 0,
          playCompletes: 0,
        },
      );
    }
    return { days: out };
  });
}

export async function getRetentionCohorts(pool: Pool, days: number) {
  return withAdminDb(pool, async (q) => {
    const { rows } = await q(
      `WITH first_seen AS (
         SELECT visitor_id, MIN(ts::date) AS cohort
         FROM analytics_events
         WHERE name = 'page.view' AND is_staff = false
           AND ts > now() - ($1::text || ' days')::interval
         GROUP BY visitor_id
       ),
       activity AS (
         SELECT e.visitor_id, e.ts::date AS day
         FROM analytics_events e
         JOIN first_seen f ON f.visitor_id = e.visitor_id
         WHERE e.name = 'page.view' AND e.is_staff = false
         GROUP BY e.visitor_id, e.ts::date
       )
       SELECT f.cohort::text AS cohort,
              (a.day - f.cohort) AS day_offset,
              COUNT(DISTINCT a.visitor_id)::int AS visitors
       FROM first_seen f
       JOIN activity a ON a.visitor_id = f.visitor_id
       WHERE (a.day - f.cohort) BETWEEN 0 AND 14
       GROUP BY f.cohort, day_offset
       ORDER BY f.cohort DESC, day_offset ASC
       LIMIT 200`,
      [String(Math.max(days, 21))],
    );
    return { cohorts: rows };
  });
}

export async function getGameEngagement(pool: Pool, days: number) {
  return withAdminDb(pool, async (q) => {
    const { rows } = await q(
      `SELECT COALESCE(props->>'gameId', 'unknown') AS game_id,
              name,
              COUNT(*)::int AS events,
              COUNT(DISTINCT visitor_id)::int AS visitors
       FROM analytics_events
       WHERE name IN ('play.start','play.complete','play.fail','play.abandon','catalogue.open')
         AND ts > now() - ($1::text || ' days')::interval
         AND is_staff = false
       GROUP BY 1, 2
       ORDER BY events DESC`,
      [String(days)],
    );
    return { byGame: rows };
  });
}

export async function getVisitorTimeline(pool: Pool, visitorId: string, limit: number) {
  return withAdminDb(pool, async (q) => {
    const { rows: visitor } = await q(
      `SELECT id, user_id, first_seen_at, last_seen_at, is_staff,
              visit_count, page_view_count, event_count, total_active_ms,
              last_device_class, last_os, last_browser, last_language, last_screen,
              last_geo_country, last_ip_hash
       FROM analytics_visitors WHERE id = $1`,
      [visitorId],
    );
    if (!visitor.length) return null;
    const { rows: events } = await q(
      `SELECT id, name, ts, path, referrer, utm_source, via, geo_country, device_class,
              is_staff, ip_hash, props, session_id, user_id
       FROM analytics_events
       WHERE visitor_id = $1
       ORDER BY ts DESC
       LIMIT $2`,
      [visitorId, limit],
    );
    const { rows: devices } = await q(
      `SELECT id, ua_hash, device_class, os, browser, language, screen,
              first_seen_at, last_seen_at
       FROM analytics_devices
       WHERE visitor_id = $1
       ORDER BY last_seen_at DESC`,
      [visitorId],
    );
    const v = visitor[0]!;
    return {
      visitor: {
        id: v.id,
        userId: v.user_id,
        firstSeenAt: v.first_seen_at,
        lastSeenAt: v.last_seen_at,
        isStaff: v.is_staff,
        isReturning: Number(v.visit_count ?? 0) > 1,
        visitCount: num(v.visit_count),
        pageViewCount: num(v.page_view_count),
        eventCount: num(v.event_count),
        totalActiveMs: num(v.total_active_ms),
        lastDeviceClass: v.last_device_class != null ? String(v.last_device_class) : null,
        lastOs: v.last_os != null ? String(v.last_os) : null,
        lastBrowser: v.last_browser != null ? String(v.last_browser) : null,
        lastLanguage: v.last_language != null ? String(v.last_language) : null,
        lastScreen: v.last_screen != null ? String(v.last_screen) : null,
        lastGeoCountry: v.last_geo_country != null ? String(v.last_geo_country) : null,
        lastIpHash: v.last_ip_hash != null ? String(v.last_ip_hash) : null,
      },
      devices: devices.map((d) => ({
        id: d.id,
        uaHash: d.ua_hash,
        deviceClass: d.device_class,
        os: d.os,
        browser: d.browser,
        language: d.language,
        screen: d.screen,
        firstSeenAt: d.first_seen_at,
        lastSeenAt: d.last_seen_at,
      })),
      events: events.map((e) => ({
        id: e.id,
        name: e.name,
        ts: e.ts,
        path: e.path,
        referrer: e.referrer,
        utmSource: e.utm_source,
        via: e.via,
        geoCountry: e.geo_country,
        deviceClass: e.device_class,
        isStaff: e.is_staff,
        ipHash: e.ip_hash,
        props: e.props,
        sessionId: e.session_id,
        userId: e.user_id,
      })),
    };
  });
}

export async function getPlayPath(pool: Pool, playId: string) {
  return withAdminDb(pool, async (q) => {
    const { rows } = await q(
      `SELECT play_id, visitor_id, session_id, codec_version, move_count, path_blob, updated_at
       FROM analytics_play_paths WHERE play_id = $1`,
      [playId],
    );
    if (!rows.length) return null;
    const row = rows[0]!;
    const blob = row.path_blob;
    let cells: { r: number; c: number }[] = [];
    if (blob) {
      const bytes =
        blob instanceof Uint8Array
          ? blob
          : typeof Buffer !== 'undefined' && Buffer.isBuffer(blob)
            ? new Uint8Array(blob)
            : new Uint8Array();
      cells = await decodePlayPath(bytes);
    }
    return {
      playId: row.play_id,
      visitorId: row.visitor_id,
      sessionId: row.session_id,
      codecVersion: row.codec_version,
      moveCount: row.move_count,
      updatedAt: row.updated_at,
      cells,
    };
  });
}

export async function exportVisitorData(pool: Pool, visitorId: string) {
  const timeline = await getVisitorTimeline(pool, visitorId, 5000);
  if (!timeline) return null;
  return withAdminDb(pool, async (q) => {
    const { rows: paths } = await q(
      `SELECT play_id, move_count, codec_version, updated_at FROM analytics_play_paths WHERE visitor_id = $1`,
      [visitorId],
    );
    return { ...timeline, paths };
  });
}

export async function deleteVisitorData(pool: Pool, visitorId: string) {
  return withAdminDb(pool, async (q) => {
    await q(`DELETE FROM analytics_play_paths WHERE visitor_id = $1`, [visitorId]);
    await q(`DELETE FROM analytics_events WHERE visitor_id = $1`, [visitorId]);
    await q(`DELETE FROM analytics_devices WHERE visitor_id = $1`, [visitorId]);
    await q(`DELETE FROM analytics_visitors WHERE id = $1`, [visitorId]);
    return { ok: true as const };
  });
}

export async function exportUserAnalytics(pool: Pool, userId: string) {
  return withAdminDb(pool, async (q) => {
    const { rows: visitors } = await q(`SELECT id FROM analytics_visitors WHERE user_id = $1`, [
      userId,
    ]);
    const bundles = [];
    for (const v of visitors) {
      bundles.push(await exportVisitorData(pool, String(v.id)));
    }
    const { rows: events } = await q(
      `SELECT id, name, ts, path, ip_hash, props, visitor_id
       FROM analytics_events WHERE user_id = $1 ORDER BY ts DESC LIMIT 5000`,
      [userId],
    );
    return { userId, visitors: bundles, events };
  });
}

export async function deleteUserAnalytics(pool: Pool, userId: string) {
  const visitorIds = await withAdminDb(pool, async (q) => {
    const { rows } = await q(`SELECT id FROM analytics_visitors WHERE user_id = $1`, [userId]);
    return rows.map((r) => String(r.id));
  });
  for (const id of visitorIds) {
    await deleteVisitorData(pool, id);
  }
  await withAdminDb(pool, async (q) => {
    await q(`DELETE FROM analytics_events WHERE user_id = $1`, [userId]);
  });
  return { ok: true as const, visitorsDeleted: visitorIds.length };
}

export async function recomputeDailyRollups(pool: Pool, day?: string) {
  const target = day ?? todayUtc();
  return withAdminDb(pool, async (q) => {
    await q(`DELETE FROM analytics_daily_rollups WHERE day = $1::date`, [target]);
    await q(
      `INSERT INTO analytics_daily_rollups (day, name, geo_country, device_class, is_staff, event_count, visitor_count)
       SELECT $1::date,
              name,
              COALESCE(geo_country, ''),
              COALESCE(device_class, ''),
              is_staff,
              COUNT(*)::int,
              COUNT(DISTINCT visitor_id)::int
       FROM analytics_events
       WHERE ts::date = $1::date
       GROUP BY name, COALESCE(geo_country, ''), COALESCE(device_class, ''), is_staff`,
      [target],
    );
    return { ok: true as const, day: target };
  });
}

function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function markAbandonedPlays(pool: Pool) {
  return withAdminDb(pool, async (q) => {
    // Started plays with a page.hide / ui.idle after start and no complete within 30m.
    const { rows } = await q(
      `INSERT INTO analytics_events (
         client_event_id, visitor_id, session_id, user_id, name, ts, path, props, is_staff
       )
       SELECT gen_random_uuid(), e.visitor_id, e.session_id, e.user_id, 'play.abandon', now(), e.path,
              jsonb_build_object('playId', e.props->>'playId', 'reason', 'timeout'),
              e.is_staff
       FROM analytics_events e
       WHERE e.name = 'play.start'
         AND e.ts < now() - interval '30 minutes'
         AND e.ts > now() - interval '2 days'
         AND e.props ? 'playId'
         AND NOT EXISTS (
           SELECT 1 FROM analytics_events c
           WHERE c.visitor_id = e.visitor_id
             AND c.name IN ('play.complete','play.fail','play.abandon')
             AND c.props->>'playId' = e.props->>'playId'
         )
       RETURNING id`,
    );
    return { abandoned: rows.length };
  });
}

export async function cleanupAnalytics(
  pool: Pool,
  opts: { olderThanDays?: number; dryRun?: boolean; orphans?: boolean },
) {
  const days = opts.olderThanDays ?? 3650;
  const orphans = opts.orphans === true;
  return withAdminDb(pool, async (q) => {
    const { rows: counts } = await q(
      `SELECT
         (SELECT COUNT(*)::int FROM analytics_events WHERE ts < now() - ($1::text || ' days')::interval) AS events,
         (SELECT COUNT(*)::int FROM analytics_play_paths WHERE updated_at < now() - ($1::text || ' days')::interval) AS paths`,
      [String(days)],
    );

    let orphanCount = 0;
    if (orphans) {
      const { rows: orphanRows } = await q(
        `SELECT COUNT(*)::int AS n
         FROM analytics_visitors v
         WHERE v.user_id IS NULL
           AND COALESCE(v.event_count, 0) <= 1
           AND v.last_seen_at < now() - ($1::text || ' days')::interval`,
        [String(Math.max(days, 1))],
      );
      orphanCount = num(orphanRows[0]?.n);
    }

    if (opts.dryRun) {
      return {
        dryRun: true,
        wouldDelete: { ...counts[0], orphanVisitors: orphanCount },
      };
    }

    await q(
      `DELETE FROM analytics_play_paths WHERE updated_at < now() - ($1::text || ' days')::interval`,
      [String(days)],
    );
    await q(`DELETE FROM analytics_events WHERE ts < now() - ($1::text || ' days')::interval`, [
      String(days),
    ]);

    let deletedOrphans = 0;
    if (orphans) {
      const { rows: deleted } = await q(
        `DELETE FROM analytics_visitors v
         WHERE v.user_id IS NULL
           AND COALESCE(v.event_count, 0) <= 1
           AND v.last_seen_at < now() - ($1::text || ' days')::interval
         RETURNING v.id`,
        [String(Math.max(days, 1))],
      );
      deletedOrphans = deleted.length;
    }

    return {
      dryRun: false,
      deleted: { ...counts[0], orphanVisitors: deletedOrphans },
    };
  });
}

/** Engaged / unique; 0 when no visitors. */
export function computeEngagementRate(uniqueVisitors: number, engagedVisitors: number): number {
  if (uniqueVisitors <= 0) return 0;
  return engagedVisitors / uniqueVisitors;
}

export async function buildAnalyticsDigest(pool: Pool, days: number) {
  return withAdminDb(pool, async (q) => {
    const { rows: totals } = await q(
      `SELECT COUNT(*)::int AS events,
              COUNT(DISTINCT visitor_id)::int AS visitors,
              COUNT(DISTINCT visitor_id) FILTER (WHERE name = 'play.start')::int AS engaged,
              COUNT(*) FILTER (WHERE name = 'play.complete')::int AS completions,
              COUNT(DISTINCT visitor_id) FILTER (WHERE name = 'play.complete')::int AS completed_visitors,
              COUNT(*) FILTER (WHERE name = 'play.abandon')::int AS abandons,
              COUNT(*) FILTER (WHERE name = 'error.client' OR name = 'error.api')::int AS errors
       FROM analytics_events
       WHERE ts > now() - ($1::text || ' days')::interval AND is_staff = false`,
      [String(days)],
    );
    const { rows: bots } = await q(
      `SELECT COALESCE(SUM(count), 0)::int AS bot_rejects
       FROM analytics_bot_rejects
       WHERE day >= (CURRENT_DATE - (($1::int) - 1))`,
      [days],
    );
    const { rows: botReasons } = await q(
      `SELECT reason, SUM(count)::int AS count
       FROM analytics_bot_rejects
       WHERE day >= (CURRENT_DATE - (($1::int) - 1))
       GROUP BY reason
       ORDER BY count DESC
       LIMIT 5`,
      [days],
    );
    const t = totals[0] ?? {};
    const uniqueVisitors = num(t.visitors);
    const engagedVisitors = num(t.engaged);
    return {
      days,
      events: num(t.events),
      visitors: uniqueVisitors,
      uniqueVisitors,
      engagedVisitors,
      engagementRate: computeEngagementRate(uniqueVisitors, engagedVisitors),
      completions: num(t.completions),
      completedVisitors: num(t.completed_visitors),
      abandons: num(t.abandons),
      errors: num(t.errors),
      botRejects: num(bots[0]?.bot_rejects),
      botReasons: botReasons.map((r) => ({
        reason: String(r.reason),
        count: num(r.count),
      })),
    };
  });
}

const TRAFFIC_ALERT_KEY = 'traffic_new_visitors';

export type NewVisitorTrafficAlert = {
  fire: boolean;
  newCount: number;
  since: string;
  sample: {
    id: string;
    firstSeenAt: string;
    geoCountry: string | null;
    deviceClass: string | null;
  }[];
  topCountries: { country: string; count: number }[];
  topDevices: { device: string; count: number }[];
};

/** New non-staff visitors since watermark; one digest email when count > 0. */
export async function collectNewVisitorTrafficAlert(pool: Pool): Promise<NewVisitorTrafficAlert> {
  return withAdminDb(pool, async (q) => {
    const { rows: stateRows } = await q(
      `SELECT last_fired_at, meta FROM analytics_alert_state WHERE key = $1`,
      [TRAFFIC_ALERT_KEY],
    );
    const meta = (stateRows[0]?.meta ?? {}) as Record<string, unknown>;
    const watermarkRaw =
      typeof meta.watermark === 'string'
        ? meta.watermark
        : stateRows[0]?.last_fired_at
          ? String(stateRows[0].last_fired_at)
          : null;
    const since = watermarkRaw ?? new Date(Date.now() - 60 * 60 * 1000).toISOString();

    const { rows: countRows } = await q(
      `SELECT COUNT(*)::int AS n
       FROM analytics_visitors
       WHERE first_seen_at > $1::timestamptz AND is_staff = false`,
      [since],
    );
    const newCount = num(countRows[0]?.n);
    if (newCount === 0) {
      return {
        fire: false,
        newCount: 0,
        since,
        sample: [],
        topCountries: [],
        topDevices: [],
      };
    }

    const { rows: sampleRows } = await q(
      `SELECT v.id, v.first_seen_at,
              (SELECT e.geo_country FROM analytics_events e
               WHERE e.visitor_id = v.id AND e.is_staff = false
               ORDER BY e.ts DESC LIMIT 1) AS geo_country,
              (SELECT e.device_class FROM analytics_events e
               WHERE e.visitor_id = v.id AND e.is_staff = false
               ORDER BY e.ts DESC LIMIT 1) AS device_class
       FROM analytics_visitors v
       WHERE v.first_seen_at > $1::timestamptz AND v.is_staff = false
       ORDER BY v.first_seen_at DESC
       LIMIT 10`,
      [since],
    );

    const { rows: countryRows } = await q(
      `SELECT COALESCE(e.geo_country, '(none)') AS country, COUNT(DISTINCT v.id)::int AS count
       FROM analytics_visitors v
       LEFT JOIN LATERAL (
         SELECT geo_country FROM analytics_events e
         WHERE e.visitor_id = v.id AND e.is_staff = false
         ORDER BY e.ts DESC LIMIT 1
       ) e ON true
       WHERE v.first_seen_at > $1::timestamptz AND v.is_staff = false
       GROUP BY 1
       ORDER BY count DESC
       LIMIT 5`,
      [since],
    );

    const { rows: deviceRows } = await q(
      `SELECT COALESCE(e.device_class, '(none)') AS device, COUNT(DISTINCT v.id)::int AS count
       FROM analytics_visitors v
       LEFT JOIN LATERAL (
         SELECT device_class FROM analytics_events e
         WHERE e.visitor_id = v.id AND e.is_staff = false
         ORDER BY e.ts DESC LIMIT 1
       ) e ON true
       WHERE v.first_seen_at > $1::timestamptz AND v.is_staff = false
       GROUP BY 1
       ORDER BY count DESC
       LIMIT 5`,
      [since],
    );

    return {
      fire: true,
      newCount,
      since,
      sample: sampleRows.map((r) => ({
        id: String(r.id),
        firstSeenAt: String(r.first_seen_at),
        geoCountry: r.geo_country != null ? String(r.geo_country) : null,
        deviceClass: r.device_class != null ? String(r.device_class) : null,
      })),
      topCountries: countryRows.map((r) => ({
        country: String(r.country),
        count: num(r.count),
      })),
      topDevices: deviceRows.map((r) => ({
        device: String(r.device),
        count: num(r.count),
      })),
    };
  });
}

/** Advance traffic alert watermark after a successful send (or bootstrap). */
export async function markTrafficAlertSent(
  pool: Pool,
  meta: { watermark: string; newCount: number; since: string },
): Promise<void> {
  await withAdminDb(pool, async (q) => {
    await markAlertFired(q, TRAFFIC_ALERT_KEY, meta);
  });
}

export async function shouldFireAlert(
  q: QueryFn,
  key: string,
  cooldownHours: number,
): Promise<boolean> {
  const { rows } = await q(`SELECT last_fired_at FROM analytics_alert_state WHERE key = $1`, [key]);
  if (!rows.length) return true;
  const last = rows[0]?.last_fired_at ? new Date(String(rows[0].last_fired_at)).getTime() : 0;
  return Date.now() - last > cooldownHours * 3600_000;
}

export async function markAlertFired(q: QueryFn, key: string, meta: Record<string, unknown>) {
  await q(
    `INSERT INTO analytics_alert_state (key, last_fired_at, meta)
     VALUES ($1, now(), $2::jsonb)
     ON CONFLICT (key) DO UPDATE SET last_fired_at = now(), meta = EXCLUDED.meta`,
    [key, JSON.stringify(meta)],
  );
}

export async function checkCompletionDropAlert(pool: Pool): Promise<{
  fire: boolean;
  today: number;
  yesterday: number;
  dropPct: number;
} | null> {
  return withAdminDb(pool, async (q) => {
    const { rows } = await q(
      `SELECT
         COUNT(*) FILTER (WHERE ts::date = CURRENT_DATE AND name = 'play.complete' AND is_staff = false)::int AS today,
         COUNT(*) FILTER (WHERE ts::date = CURRENT_DATE - 1 AND name = 'play.complete' AND is_staff = false)::int AS yesterday
       FROM analytics_events
       WHERE ts >= CURRENT_DATE - 1`,
    );
    const today = num(rows[0]?.today);
    const yesterday = num(rows[0]?.yesterday);
    if (yesterday < 5) return null;
    const dropPct = ((yesterday - today) / yesterday) * 100;
    if (dropPct < 40) return null;
    const ok = await shouldFireAlert(q, 'completions_drop_40', 12);
    if (!ok) return { fire: false, today, yesterday, dropPct };
    await markAlertFired(q, 'completions_drop_40', { today, yesterday, dropPct });
    return { fire: true, today, yesterday, dropPct };
  });
}

export async function searchVisitors(pool: Pool, qstr: string, limit: number) {
  return withAdminDb(pool, async (q) => {
    const { rows } = await q(
      `SELECT v.id, v.user_id, v.first_seen_at, v.last_seen_at, v.is_staff,
              v.visit_count, v.page_view_count, v.event_count, v.total_active_ms,
              v.last_device_class, v.last_os, v.last_browser, v.last_geo_country, v.last_ip_hash,
              u.email
       FROM analytics_visitors v
       LEFT JOIN users u ON u.id = v.user_id
       WHERE ($1 = '' OR v.id::text ILIKE '%' || $1 || '%' OR u.email ILIKE '%' || $1 || '%')
       ORDER BY v.last_seen_at DESC
       LIMIT $2`,
      [qstr, limit],
    );
    return {
      visitors: rows.map((r) => ({
        id: r.id,
        userId: r.user_id,
        email: r.email,
        firstSeenAt: r.first_seen_at,
        lastSeenAt: r.last_seen_at,
        isStaff: r.is_staff,
        visitCount: num(r.visit_count),
        pageViewCount: num(r.page_view_count),
        eventCount: num(r.event_count),
        totalActiveMs: num(r.total_active_ms),
        lastDeviceClass: r.last_device_class != null ? String(r.last_device_class) : null,
        lastOs: r.last_os != null ? String(r.last_os) : null,
        lastBrowser: r.last_browser != null ? String(r.last_browser) : null,
        lastGeoCountry: r.last_geo_country != null ? String(r.last_geo_country) : null,
        lastIpHash: r.last_ip_hash != null ? String(r.last_ip_hash) : null,
      })),
    };
  });
}
