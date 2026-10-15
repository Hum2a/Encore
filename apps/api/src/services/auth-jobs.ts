import type { ApiEnv } from '../env.js';
import { createDbPool } from '../db/client.js';
import { purgeOldEmailEvents, purgeSoftDeletedUsers } from './account.js';
import { runAnalyticsJobs } from './analytics-jobs.js';
import { loadVerifyEngine, verifyRankedBattles } from './summit-verify.js';
import { summitVerifyEnabled } from '../env.js';

export async function runAuthMaintenanceJobs(env: ApiEnv): Promise<void> {
  const url = env.DATABASE_URL?.trim();
  if (!url) return;
  const pool = createDbPool(url);
  const grace = Math.max(1, Number(env.ACCOUNT_DELETE_GRACE_DAYS ?? 14));
  const purged = await purgeSoftDeletedUsers(pool, grace, env);
  if (purged > 0) console.log(`[auth:jobs] hard-purged ${purged} soft-deleted users`);
  const emails = await purgeOldEmailEvents(pool, 90);
  if (emails > 0) console.log(`[auth:jobs] purged ${emails} email_events >90d`);
}

/** Prod cron: analytics + auth maintenance. Staging should not register crons. */
export async function runScheduledJobs(env: ApiEnv): Promise<void> {
  const envName = env.ENVIRONMENT ?? 'development';
  if (envName === 'staging') {
    console.log('[cron] skipped on staging');
    return;
  }
  await runAnalyticsJobs(env);
  if (envName === 'production' || envName === 'development') {
    await runAuthMaintenanceJobs(env);
  }
  if (summitVerifyEnabled(env)) await runSummitVerifyJob(env);
}

/** Opt-in Summit verification: a capped batch of closed-day ranked battles per run. */
export async function runSummitVerifyJob(env: ApiEnv): Promise<void> {
  const url = env.DATABASE_URL?.trim();
  if (!url) return;
  const engine = await loadVerifyEngine();
  if (!engine) {
    console.warn(
      '[summit:verify] SUMMIT_SERVER_VERIFY is on but the verify engine is not deployed',
    );
    return;
  }
  const summary = await verifyRankedBattles(createDbPool(url), engine, {
    before: new Date().toISOString().slice(0, 10),
    limit: Number(env.SUMMIT_VERIFY_BATCH ?? 20) || 20,
  });
  if (summary.checked) console.log('[summit:verify]', JSON.stringify(summary));
}
