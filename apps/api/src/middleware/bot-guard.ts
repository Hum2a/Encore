import { createMiddleware } from 'hono/factory';
import { classifyBot } from '@encore/analytics';
import type { ApiEnv } from '../env.js';

type CfProps = {
  botManagement?: { score?: number; verifiedBot?: boolean };
};

export type BotCheck = { bot: boolean; reason?: string };

/**
 * Cheap crawler check that never touches the database.
 * Uses Cloudflare verified-bot data when present, plus the analytics UA filter.
 */
export function detectBot(req: Request): BotCheck {
  const cf = (req as Request & { cf?: CfProps }).cf;
  if (cf?.botManagement?.verifiedBot === true) {
    return { bot: true, reason: 'cf_verified_bot' };
  }
  return classifyBot({
    userAgent: req.headers.get('user-agent'),
    cfBotScore: cf?.botManagement?.score ?? null,
  });
}

const NIL_UUID = '00000000-0000-4000-8000-000000000000';

/**
 * Answer bots before requireDb / requireSession so crawler traffic cannot wake Neon.
 * Analytics gets a schema-valid 200 so the client drops the batch instead of retrying.
 * Session and plays get an empty 204.
 */
export const rejectBotsEarly = createMiddleware<{ Bindings: ApiEnv }>(async (c, next) => {
  if (c.req.method !== 'POST') return next();
  const verdict = detectBot(c.req.raw);
  if (!verdict.bot) return next();
  console.log('[bot-guard] skipped', c.req.path, verdict.reason ?? 'bot');
  if (c.req.path === '/v1/analytics/ingest') {
    return c.json({
      ok: true as const,
      visitorId: NIL_UUID,
      accepted: 0,
      duplicates: 0,
      rejected: 0,
      isNewVisitor: false,
    });
  }
  return c.body(null, 204);
});
