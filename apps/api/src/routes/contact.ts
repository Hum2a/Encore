import { Hono } from 'hono';
import { getCookie } from 'hono/cookie';
import { contactSubmitSchema } from '@encore/shared';
import type { Pool } from '@neondatabase/serverless';
import type { ApiEnv, SessionVariables } from '../env.js';
import { accountsEnabled } from '../env.js';
import { requireDb } from '../middleware/session.js';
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
