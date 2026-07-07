import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { getCookie, setCookie } from 'hono/cookie';
import {
  archiveResponseSchema,
  healthResponseSchema,
  sessionResponseSchema,
  statsResponseSchema,
  type ArchiveResponse,
  type HealthResponse,
  type SessionResponse,
  type StatsResponse,
} from '@encore/shared';

type Env = {
  SESSION_SECRET?: string;
  VERSION?: string;
};

const app = new Hono<{ Bindings: Env }>();

app.use(
  '*',
  cors({
    origin: (origin) => origin ?? '*',
    credentials: true,
  }),
);

function sessionSecret(env: Env): string {
  return env.SESSION_SECRET ?? 'dev-insecure-session-secret';
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function sign(value: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(value));
  return toBase64Url(new Uint8Array(sig));
}

async function verifySignedCookie(raw: string | undefined, secret: string): Promise<string | null> {
  if (!raw) return null;
  const [sessionId, sig] = raw.split('.');
  if (!sessionId || !sig) return null;
  const expected = await sign(sessionId, secret);
  return sig === expected ? sessionId : null;
}

app.get('/v1/healthz', (c) => {
  const body: HealthResponse = healthResponseSchema.parse({ ok: true });
  return c.json(body);
});

app.post('/v1/session', async (c) => {
  const secret = sessionSecret(c.env);
  const existingId = await verifySignedCookie(getCookie(c, 'encore_session'), secret);
  if (existingId) {
    const body: SessionResponse = sessionResponseSchema.parse({
      sessionId: existingId,
      createdAt: new Date().toISOString(),
    });
    return c.json(body);
  }

  const sessionId = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  const signature = await sign(sessionId, secret);
  setCookie(c, 'encore_session', `${sessionId}.${signature}`, {
    httpOnly: true,
    sameSite: 'Lax',
    path: '/',
    secure: c.req.url.startsWith('https'),
    maxAge: 60 * 60 * 24 * 365,
  });
  const body: SessionResponse = sessionResponseSchema.parse({ sessionId, createdAt });
  return c.json(body);
});

app.get('/v1/stats/:game', async (c) => {
  const secret = sessionSecret(c.env);
  const sessionId = await verifySignedCookie(getCookie(c, 'encore_session'), secret);
  if (!sessionId) return c.json({ error: 'Unauthorized' }, 401);

  const body: StatsResponse = statsResponseSchema.parse({
    gameId: c.req.param('game'),
    plays: 0,
    wins: 0,
    winRate: 0,
    bestTimeMs: null,
    currentStreak: 0,
    maxStreak: 0,
  });
  return c.json(body);
});

app.get('/v1/archive/:game', async (c) => {
  const secret = sessionSecret(c.env);
  const sessionId = await verifySignedCookie(getCookie(c, 'encore_session'), secret);
  if (!sessionId) return c.json({ error: 'Unauthorized' }, 401);

  const body: ArchiveResponse = archiveResponseSchema.parse({
    gameId: c.req.param('game'),
    entries: [],
  });
  return c.json(body);
});

export default app;
