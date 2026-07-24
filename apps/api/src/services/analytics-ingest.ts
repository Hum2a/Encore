import { classifyBot, parseUserAgent, PATH_CODEC_VERSION } from '@encore/analytics';
import type { AnalyticsIngestRequest } from '@encore/shared';
import { canAccessAdminPanel, parseRole } from '@encore/shared';
import type { Pool } from '@neondatabase/serverless';
import { withAdminDb, type QueryFn } from '../db/client.js';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Gap after which a page.view starts a new visit. */
const VISIT_GAP_MS = 30 * 60 * 1000;

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

function b64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function isUuid(value: string | null | undefined): value is string {
  return typeof value === 'string' && UUID_RE.test(value);
}

function resolveVisitorId(
  bodyVisitorId: string | undefined,
  cookieVisitorId: string | null | undefined,
): string | undefined {
  if (isUuid(bodyVisitorId)) return bodyVisitorId;
  if (isUuid(cookieVisitorId)) return cookieVisitorId;
  return undefined;
}

async function bumpBotReject(q: QueryFn, reason: string): Promise<void> {
  await q(
    `INSERT INTO analytics_bot_rejects (day, reason, count)
     VALUES ($1::date, $2, 1)
     ON CONFLICT (day, reason) DO UPDATE SET count = analytics_bot_rejects.count + 1`,
    [todayUtc(), reason],
  );
}

function visibleMsFromProps(props: Record<string, unknown> | undefined): number {
  const raw = props?.visibleMs;
  const n = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(Math.round(n), 30 * 60 * 1000);
}

export type IngestContext = {
  sessionId: string;
  userId: string | null;
  role: string | null;
  ip: string | null;
  userAgent: string | null;
  geoCountry: string | null;
  cfBotScore: number | null;
  /** Verified encore_vid cookie — used when body omits visitorId. */
  cookieVisitorId: string | null;
};

export async function ingestAnalytics(
  pool: Pool,
  ctx: IngestContext,
  body: AnalyticsIngestRequest,
): Promise<{
  visitorId: string;
  accepted: number;
  duplicates: number;
  rejected: number;
  isNewVisitor: boolean;
}> {
  const verdict = classifyBot({
    userAgent: ctx.userAgent,
    cfBotScore: ctx.cfBotScore,
    eventRatePerMinute: body.events.length * 6,
  });

  return withAdminDb(pool, async (q) => {
    if (verdict.bot) {
      await bumpBotReject(q, verdict.reason ?? 'bot');
      const visitorId =
        resolveVisitorId(body.visitorId, ctx.cookieVisitorId) ?? crypto.randomUUID();
      return {
        visitorId,
        accepted: 0,
        duplicates: 0,
        rejected: body.events.length,
        isNewVisitor: false,
      };
    }

    const isStaff = canAccessAdminPanel(parseRole(ctx.role));
    let visitorId = resolveVisitorId(body.visitorId, ctx.cookieVisitorId);
    let isNewVisitor = false;
    let previousLastSeen: string | null = null;

    if (visitorId) {
      const existing = await q(
        `SELECT id, last_seen_at FROM analytics_visitors WHERE id = $1`,
        [visitorId],
      );
      if (!existing.rows.length) {
        await q(
          `INSERT INTO analytics_visitors (id, user_id, is_staff, visit_count)
           VALUES ($1, $2, $3, 1)`,
          [visitorId, ctx.userId, isStaff],
        );
        isNewVisitor = true;
      } else {
        previousLastSeen = String(existing.rows[0]!.last_seen_at);
        await q(
          `UPDATE analytics_visitors
           SET last_seen_at = now(),
               user_id = COALESCE($2::uuid, user_id),
               is_staff = is_staff OR $3
           WHERE id = $1`,
          [visitorId, ctx.userId, isStaff],
        );
      }
    } else {
      visitorId = crypto.randomUUID();
      await q(
        `INSERT INTO analytics_visitors (id, user_id, is_staff, visit_count)
         VALUES ($1, $2, $3, 1)`,
        [visitorId, ctx.userId, isStaff],
      );
      isNewVisitor = true;
    }

    const ua = ctx.userAgent ?? '';
    const uaHash = await sha256Hex(ua || 'unknown');
    const { os, browser } = parseUserAgent(ua);
    const sample = body.events[0];
    const deviceClass = sample?.deviceClass ?? null;
    const language = sample?.language ?? null;
    const screen = sample?.screen ?? null;

    const deviceRows = await q(
      `INSERT INTO analytics_devices (visitor_id, ua_hash, device_class, os, browser, language, screen)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (visitor_id, ua_hash) DO UPDATE
         SET last_seen_at = now(),
             device_class = COALESCE(EXCLUDED.device_class, analytics_devices.device_class),
             os = COALESCE(EXCLUDED.os, analytics_devices.os),
             browser = COALESCE(EXCLUDED.browser, analytics_devices.browser),
             language = COALESCE(EXCLUDED.language, analytics_devices.language),
             screen = COALESCE(EXCLUDED.screen, analytics_devices.screen)
       RETURNING id`,
      [visitorId, uaHash, deviceClass, os, browser, language, screen],
    );
    const deviceId = String(deviceRows.rows[0]?.id);

    const ipRaw = ctx.ip;
    const ipHash = ipRaw ? await sha256Hex(ipRaw) : null;

    let accepted = 0;
    let duplicates = 0;
    let rejected = 0;
    let pageViews = 0;
    let dwellMs = 0;

    for (const ev of body.events) {
      try {
        const inserted = await q(
          `INSERT INTO analytics_events (
             client_event_id, visitor_id, session_id, user_id, device_id, name, ts,
             path, referrer, utm_source, utm_medium, utm_campaign, utm_content, utm_term,
             via, geo_country, device_class, is_staff, ip_hash, ip_raw, props
           ) VALUES (
             $1,$2,$3,$4,$5,$6,$7::timestamptz,
             $8,$9,$10,$11,$12,$13,$14,
             $15,$16,$17,$18,$19,$20,$21::jsonb
           )
           ON CONFLICT (visitor_id, client_event_id) DO NOTHING
           RETURNING id`,
          [
            ev.clientEventId,
            visitorId,
            ctx.sessionId,
            ctx.userId,
            deviceId,
            ev.name,
            ev.ts,
            ev.path ?? null,
            ev.referrer ?? null,
            ev.utmSource ?? null,
            ev.utmMedium ?? null,
            ev.utmCampaign ?? null,
            ev.utmContent ?? null,
            ev.utmTerm ?? null,
            ev.via ?? null,
            ctx.geoCountry,
            ev.deviceClass ?? deviceClass,
            isStaff,
            ipHash,
            ipRaw,
            JSON.stringify(ev.props ?? {}),
          ],
        );

        if (!inserted.rows.length) {
          duplicates += 1;
          continue;
        }
        accepted += 1;
        if (ev.name === 'page.view') pageViews += 1;
        if (ev.name === 'page.hide') dwellMs += visibleMsFromProps(ev.props);

        if (ev.pathBlobBase64 && ev.playId) {
          const blob = b64ToBytes(ev.pathBlobBase64);
          await q(
            `INSERT INTO analytics_play_paths (
               play_id, visitor_id, session_id, codec_version, move_count, path_blob
             ) VALUES ($1,$2,$3,$4,$5,$6)
             ON CONFLICT (play_id) DO UPDATE SET
               path_blob = EXCLUDED.path_blob,
               move_count = EXCLUDED.move_count,
               updated_at = now()`,
            [
              ev.playId,
              visitorId,
              ctx.sessionId,
              PATH_CODEC_VERSION,
              ev.moveCount ?? 0,
              Buffer.from(blob),
            ],
          );
        }
      } catch {
        rejected += 1;
      }
    }

    let visitBump = 0;
    if (!isNewVisitor && pageViews > 0 && previousLastSeen) {
      const gap = Date.now() - Date.parse(previousLastSeen);
      if (Number.isFinite(gap) && gap >= VISIT_GAP_MS) visitBump = 1;
    }

    const lastDeviceClass =
      [...body.events].reverse().find((e) => e.deviceClass)?.deviceClass ?? deviceClass;

    await q(
      `UPDATE analytics_visitors SET
         event_count = event_count + $2,
         page_view_count = page_view_count + $3,
         total_active_ms = total_active_ms + $4,
         visit_count = visit_count + $5,
         last_device_class = COALESCE($6, last_device_class),
         last_os = COALESCE($7, last_os),
         last_browser = COALESCE($8, last_browser),
         last_language = COALESCE($9, last_language),
         last_screen = COALESCE($10, last_screen),
         last_geo_country = COALESCE($11, last_geo_country),
         last_ip_hash = COALESCE($12, last_ip_hash),
         last_seen_at = now()
       WHERE id = $1`,
      [
        visitorId,
        accepted,
        pageViews,
        dwellMs,
        visitBump,
        lastDeviceClass,
        os,
        browser,
        language,
        screen,
        ctx.geoCountry,
        ipHash,
      ],
    );

    return { visitorId, accepted, duplicates, rejected, isNewVisitor };
  });
}

/** Attach visitor history to a user after claim/login (same browser). */
export async function mergeVisitorToUser(
  pool: Pool,
  visitorId: string,
  userId: string,
  isStaff: boolean,
): Promise<void> {
  await withAdminDb(pool, async (q) => {
    await q(
      `UPDATE analytics_visitors
       SET user_id = $2, is_staff = is_staff OR $3, last_seen_at = now()
       WHERE id = $1`,
      [visitorId, userId, isStaff],
    );
    await q(`UPDATE analytics_events SET user_id = $2 WHERE visitor_id = $1 AND user_id IS NULL`, [
      visitorId,
      userId,
    ]);
  });
}
