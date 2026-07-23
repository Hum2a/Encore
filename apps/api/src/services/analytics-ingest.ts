import { classifyBot, PATH_CODEC_VERSION } from '@encore/analytics';
import type { AnalyticsIngestRequest } from '@encore/shared';
import { canAccessAdminPanel, parseRole } from '@encore/shared';
import type { Pool } from '@neondatabase/serverless';
import { withAdminDb, type QueryFn } from '../db/client.js';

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

async function bumpBotReject(q: QueryFn, reason: string): Promise<void> {
  await q(
    `INSERT INTO analytics_bot_rejects (day, reason, count)
     VALUES ($1::date, $2, 1)
     ON CONFLICT (day, reason) DO UPDATE SET count = analytics_bot_rejects.count + 1`,
    [todayUtc(), reason],
  );
}

export type IngestContext = {
  sessionId: string;
  userId: string | null;
  role: string | null;
  ip: string | null;
  userAgent: string | null;
  geoCountry: string | null;
  cfBotScore: number | null;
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
      // Still ensure a stable visitor id for the cookie, but drop events.
      const visitorId = body.visitorId ?? crypto.randomUUID();
      return {
        visitorId,
        accepted: 0,
        duplicates: 0,
        rejected: body.events.length,
        isNewVisitor: false,
      };
    }

    const isStaff = canAccessAdminPanel(parseRole(ctx.role));
    let visitorId = body.visitorId;
    let isNewVisitor = false;

    if (visitorId) {
      const existing = await q(`SELECT id FROM analytics_visitors WHERE id = $1`, [visitorId]);
      if (!existing.rows.length) {
        await q(
          `INSERT INTO analytics_visitors (id, user_id, is_staff)
           VALUES ($1, $2, $3)`,
          [visitorId, ctx.userId, isStaff],
        );
        isNewVisitor = true;
      } else {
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
        `INSERT INTO analytics_visitors (id, user_id, is_staff)
         VALUES ($1, $2, $3)`,
        [visitorId, ctx.userId, isStaff],
      );
      isNewVisitor = true;
    }

    const ua = ctx.userAgent ?? '';
    const uaHash = await sha256Hex(ua || 'unknown');
    const sample = body.events[0];
    const deviceClass = sample?.deviceClass ?? null;
    const language = sample?.language ?? null;
    const screen = sample?.screen ?? null;

    const deviceRows = await q(
      `INSERT INTO analytics_devices (visitor_id, ua_hash, device_class, language, screen)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (visitor_id, ua_hash) DO UPDATE
         SET last_seen_at = now(),
             device_class = COALESCE(EXCLUDED.device_class, analytics_devices.device_class),
             language = COALESCE(EXCLUDED.language, analytics_devices.language),
             screen = COALESCE(EXCLUDED.screen, analytics_devices.screen)
       RETURNING id`,
      [visitorId, uaHash, deviceClass, language, screen],
    );
    const deviceId = String(deviceRows.rows[0]?.id);

    const ipRaw = ctx.ip;
    const ipHash = ipRaw ? await sha256Hex(ipRaw) : null;

    let accepted = 0;
    let duplicates = 0;
    let rejected = 0;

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
    await q(
      `UPDATE analytics_events SET user_id = $2 WHERE visitor_id = $1 AND user_id IS NULL`,
      [visitorId, userId],
    );
  });
}
