import type { ApiEnv } from '../env.js';
import { createDbPool } from '../db/client.js';
import {
  buildAnalyticsDigest,
  checkCompletionDropAlert,
  markAbandonedPlays,
  recomputeDailyRollups,
} from './analytics-admin.js';

async function sendAlertEmail(env: ApiEnv, subject: string, text: string): Promise<void> {
  const to = env.ANALYTICS_ALERT_EMAIL?.trim();
  const apiKey = env.RESEND_API_KEY?.trim();
  if (!to || !apiKey) {
    console.log(`[analytics:alert] (no ANALYTICS_ALERT_EMAIL/RESEND) ${subject}\n${text}`);
    return;
  }
  const from = env.EMAIL_FROM ?? 'Encore <hello@encore.casa>';
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ from, to: [to], subject, text }),
  });
  if (!res.ok) {
    console.error('[analytics:alert] Resend failed', res.status, await res.text().catch(() => ''));
  }
}

/** Cron entry: rollups, abandons, alerts, weekly digest. */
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

    // Weekly digest around Monday 00:xx UTC cron ticks.
    const now = new Date();
    if (now.getUTCDay() === 1 && now.getUTCHours() === 0) {
      const digest = await buildAnalyticsDigest(pool, 7);
      await sendAlertEmail(
        env,
        `[Encore] Weekly analytics digest`,
        [
          `Last ${digest.days} days (ex-staff):`,
          `Visitors: ${digest.visitors}`,
          `Events: ${digest.events}`,
          `Completions: ${digest.completions}`,
          `Abandons: ${digest.abandons}`,
          `Errors: ${digest.errors}`,
        ].join('\n'),
      );
    }
  } finally {
    // neon serverless pool — no explicit end required in Workers
  }
}
