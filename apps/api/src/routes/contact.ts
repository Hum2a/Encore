import { parseUserAgent } from '@encore/analytics';
import { bodyLimit } from 'hono/body-limit';
import { Hono } from 'hono';
import { getCookie } from 'hono/cookie';
import { contactSubmitSchema, ticketSubmitSchema } from '@encore/shared';
import type { Pool } from '@neondatabase/serverless';
import type { ApiEnv, SessionVariables } from '../env.js';
import { accountsEnabled } from '../env.js';
import { requireDb, requireSession } from '../middleware/session.js';
import { rateLimitContact } from '../middleware/rate-limit.js';
import { verifyTurnstile } from '../services/turnstile.js';
import { createAuth } from '../auth/auth.js';
import { verifySignedValue } from '../lib/crypto.js';
import { sessionSecret } from '../lib/secrets.js';
import {
  createContactSubmission,
  getNotifyEmailsForKind,
  updateContactEmailStatuses,
} from '../services/contact.js';
import { sendContactConfirm, sendContactStaffNotify } from '../services/contact-email.js';

type ContactEnv = {
  Bindings: ApiEnv;
  Variables: SessionVariables & { db: Pool };
};

const contact = new Hono<ContactEnv>();

contact.post(
  '/tickets',
  bodyLimit({ maxSize: 16384 }),
  requireDb,
  rateLimitContact,
  requireSession,
  async (c) => {
    const parsed = ticketSubmitSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: 'Invalid ticket' }, 400);
    const ip = c.req.header('cf-connecting-ip') ?? null;
    const check = await verifyTurnstile(c.env, parsed.data.turnstileToken, ip);
    if (!check.ok) return c.json({ error: check.error ?? 'Verification failed' }, 403);
    const userId = c.get('userId');
    // Resolve identity on the server; client-supplied account information is never trusted.
    const profile = userId
      ? (await c.get('db').query('SELECT email, name FROM users WHERE id = $1::uuid', [userId]))
          .rows[0]
      : null;
    const ticket = await createContactSubmission(
      c.get('db'),
      {
        kind: parsed.data.kind,
        body: parsed.data.body,
        subject: parsed.data.body.slice(0, 120),
        email: profile?.email ?? '',
        name: profile?.name ?? null,
      },
      {
        userId,
        sessionId: c.get('sessionId'),
        ip,
        userAgent: c.req.header('user-agent') ?? null,
        diagnostics: {
          client: parsed.data.context,
          device: parseUserAgent(c.req.header('user-agent')),
          request: {
            appVersion: c.env.VERSION ?? null,
            country: c.req.raw.cf?.country ?? null,
            region: c.req.raw.cf?.region ?? null,
            colo: c.req.raw.cf?.colo ?? null,
            ray: c.req.header('cf-ray') ?? null,
          },
        },
      },
    );
    return c.json({ ok: true, ticketNumber: ticket.ticketNumber }, 201);
  },
);

contact.post('/', requireDb, rateLimitContact, async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const parsed = contactSubmitSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Invalid request', details: parsed.error.flatten() }, 400);
  }

  const ip = c.req.header('cf-connecting-ip') ?? c.req.header('x-forwarded-for') ?? null;
  const ts = await verifyTurnstile(c.env, parsed.data.turnstileToken, ip);
  if (!ts.ok) {
    return c.json({ error: ts.error ?? 'Turnstile failed', code: 'TURNSTILE' }, 403);
  }

  let userId: string | null = null;
  let sessionId: string | null = null;
  try {
    sessionId = await verifySignedValue(getCookie(c, 'encore_session'), sessionSecret(c.env));
  } catch {
    sessionId = null;
  }

  if (accountsEnabled(c.env)) {
    try {
      const auth = createAuth(c.env, c.get('db'));
      const ba = await auth.api.getSession({ headers: c.req.raw.headers });
      if (ba?.user?.id) userId = ba.user.id;
    } catch {
      /* guest submit ok */
    }
  }

  const submission = await createContactSubmission(c.get('db'), parsed.data, {
    userId,
    sessionId,
    ip,
    userAgent: c.req.header('user-agent') ?? null,
  });

  const notifyTo = await getNotifyEmailsForKind(c.get('db'), submission.kind);
  const notifyStatus = await sendContactStaffNotify(c.env, submission, notifyTo);
  const confirmStatus = await sendContactConfirm(c.env, submission);
  await updateContactEmailStatuses(c.get('db'), submission.id, notifyStatus, confirmStatus);

  return c.json({ ok: true as const, ticketNumber: submission.ticketNumber });
});

export { contact as contactRoutes };
