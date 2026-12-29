import type { ApiEnv } from '../env.js';
import { createDbPool } from '../db/client.js';
import { webOrigin } from '../env.js';
import {
  buildAnalyticsDigest,
  checkCompletionDropAlert,
  collectNewVisitorTrafficAlert,
  markAbandonedPlays,
  markTrafficAlertSent,
  recomputeDailyRollups,
  type NewVisitorTrafficAlert,
} from './analytics-admin.js';

export function resolveTrafficAlertTo(env: ApiEnv): string | undefined {
  return env.TRAFFIC_ALERT_EMAIL?.trim() || env.ANALYTICS_ALERT_EMAIL?.trim() || undefined;
}

export function resolveTrafficEmailFrom(env: ApiEnv): string {
  return env.EMAIL_FROM_TRAFFIC?.trim() || 'Encore Traffic <traffic@encore.casa>';
}

export function formatTrafficAlertEmail(
  alert: NewVisitorTrafficAlert,
  adminUrl: string,
): { subject: string; text: string } {
  const n = alert.newCount;
  const subject = `[Encore] ${n} new visitor${n === 1 ? '' : 's'}`;
  const lines = [
    `${n} new visitor${n === 1 ? '' : 's'} since ${alert.since} (ex-staff).`,
    '',
    'Top countries:',
    ...(alert.topCountries.length
      ? alert.topCountries.map((c) => `  ${c.country}: ${c.count}`)
      : ['  (none)']),
    '',
    'Top devices:',
    ...(alert.topDevices.length
      ? alert.topDevices.map((d) => `  ${d.device}: ${d.count}`)
      : ['  (none)']),
    '',
    'Newest (up to 10):',
    ...alert.sample.map(
      (s) =>
        `  ${s.id.slice(0, 8)}… · ${s.firstSeenAt.slice(0, 19)} · ${s.geoCountry ?? '-'} · ${s.deviceClass ?? '-'}`,
    ),
    '',
    `Product admin: ${adminUrl}`,
  ];
  return { subject, text: lines.join('\n') };
}

async function sendResendEmail(
  env: ApiEnv,
  opts: { from: string; to: string; subject: string; text: string },
  logTag: string,
): Promise<boolean> {
  const apiKey = env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    console.log(`[${logTag}] (no RESEND_API_KEY) ${opts.subject}\n${opts.text}`);
    return false;
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: opts.from,
      to: [opts.to],
      subject: opts.subject,
      text: opts.text,
    }),
  });
  if (!res.ok) {
    console.error(`[${logTag}] Resend failed`, res.status, await res.text().catch(() => ''));
    return false;
  }
  return true;
}

async function sendAlertEmail(env: ApiEnv, subject: string, text: string): Promise<void> {
  const to = env.ANALYTICS_ALERT_EMAIL?.trim();
  if (!to) {
    console.log(`[analytics:alert] (no ANALYTICS_ALERT_EMAIL) ${subject}\n${text}`);
    return;
  }
  const from = env.EMAIL_FROM ?? 'Encore <hello@encore.casa>';
  await sendResendEmail(env, { from, to, subject, text }, 'analytics:alert');
}

/** Hourly new-visitor digest (one email per tick with arrivals). Exported for tests. */
export async function sendNewVisitorTrafficAlert(
  env: ApiEnv,
  pool: Parameters<typeof collectNewVisitorTrafficAlert>[0],
): Promise<'sent' | 'skipped' | 'failed'> {
  const to = resolveTrafficAlertTo(env);
  const alert = await collectNewVisitorTrafficAlert(pool);
  if (!alert.fire || alert.newCount === 0) return 'skipped';

  const adminUrl = `${webOrigin(env).replace(/\/$/, '')}/admin/product`;
  const { subject, text } = formatTrafficAlertEmail(alert, adminUrl);
  const from = resolveTrafficEmailFrom(env);

  if (!to) {
    console.log(`[analytics:traffic] (no TRAFFIC/ANALYTICS_ALERT_EMAIL) ${subject}\n${text}`);
    return 'failed';
  }

  const ok = await sendResendEmail(env, { from, to, subject, text }, 'analytics:traffic');
  if (!ok) return 'failed';

  await markTrafficAlertSent(pool, {
    watermark: new Date().toISOString(),
    newCount: alert.newCount,
    since: alert.since,
  });
  return 'sent';
}

/** Cron entry: rollups, abandons, alerts, weekly digest, traffic digest. */
export async function runAnalyticsJobs(env: ApiEnv): Promise<void> {
  const url = env.DATABASE_URL?.trim();
  if (!url) {
    console.warn('[analytics:jobs] skipped — no DATABASE_URL');
    return;
  }
  const pool = createDbPool(url);
  try {
    await recomputeDailyRollups(pool);
    const abandoned = await markAbandonedPlays(pool);
    if (abandoned.abandoned > 0) {
      console.log(`[analytics:jobs] marked ${abandoned.abandoned} abandons`);
    }

    const drop = await checkCompletionDropAlert(pool);
    if (drop?.fire) {
      await sendAlertEmail(
        env,
        `[Encore] Completions down ${drop.dropPct.toFixed(0)}%`,
        `Today: ${drop.today}\nYesterday: ${drop.yesterday}\nDrop: ${drop.dropPct.toFixed(1)}%`,
      );
    }

    const traffic = await sendNewVisitorTrafficAlert(env, pool);
    if (traffic === 'sent') {
      console.log('[analytics:jobs] sent new-visitor traffic alert');
    }

    // Weekly digest on the Monday 03:00 UTC cron tick (production cron is daily at 03:00).
    const now = new Date();
    if (now.getUTCDay() === 1 && now.getUTCHours() === 3) {
      const digest = await buildAnalyticsDigest(pool, 7);
      await sendAlertEmail(
        env,
        `[Encore] Weekly analytics digest`,
        [
          `Last ${digest.days} days (ex-staff):`,
          `Unique visitors: ${digest.uniqueVisitors}`,
          `Engaged (played): ${digest.engagedVisitors} (${(digest.engagementRate * 100).toFixed(0)}%)`,
          `Events: ${digest.events}`,
          `Completions: ${digest.completions}`,
          `Abandons: ${digest.abandons}`,
          `Bots blocked: ${digest.botRejects}`,
          `Errors: ${digest.errors}`,
        ].join('\n'),
      );
    }
  } finally {
    // neon serverless pool — no explicit end required in Workers
  }
}
