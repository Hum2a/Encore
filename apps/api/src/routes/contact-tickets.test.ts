import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Hono, type Context, type Next } from 'hono';
import { contactRoutes } from './contact.js';
import { createContactSubmission } from '../services/contact.js';
import { verifyTurnstile } from '../services/turnstile.js';

vi.mock('../auth/auth.js', () => ({ createAuth: vi.fn() }));
vi.mock('../services/contact-email.js', () => ({
  sendContactConfirm: vi.fn(),
  sendContactStaffNotify: vi.fn(),
}));
vi.mock('../middleware/session.js', () => ({
  requireDb: async (c: Context, next: Next) => {
    c.set('db', {
      query: vi
        .fn()
        .mockResolvedValue({ rows: [{ email: 'real@example.com', name: 'Real Player' }] }),
    });
    await next();
  },
  requireSession: async (c: Context, next: Next) => {
    c.set('userId', 'verified-user');
    c.set('sessionId', 'verified-session');
    await next();
  },
}));
vi.mock('../middleware/rate-limit.js', () => ({
  rateLimitContact: async (_c: Context, next: Next) => next(),
}));
vi.mock('../services/turnstile.js', () => ({ verifyTurnstile: vi.fn() }));
vi.mock('../services/contact.js', () => ({
  createContactSubmission: vi.fn(),
  getNotifyEmailsForKind: vi.fn(),
  updateContactEmailStatuses: vi.fn(),
}));
const app = new Hono().route('/contact', contactRoutes);
const context = {
  path: '/stitch',
  language: 'en',
  timezone: 'UTC',
  viewportWidth: 400,
  viewportHeight: 800,
  screenWidth: 400,
  screenHeight: 800,
  pixelRatio: 2,
  touchPoints: 0,
  online: true,
  colorScheme: 'light',
  reducedMotion: false,
};
const send = (body: unknown) =>
  app.request(
    '/contact/tickets',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'Test browser' },
      body: JSON.stringify(body),
    },
    {},
  );
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(verifyTurnstile).mockResolvedValue({ ok: true });
  vi.mocked(createContactSubmission).mockResolvedValue({
    id: 'ticket',
    ticketNumber: 'BUG-TEST',
    kind: 'bug',
    email: 'real@example.com',
    name: null,
    subject: 'Broken board',
    body: 'Broken board',
  });
});
describe('quick ticket submission', () => {
  it('uses server identity and strips unapproved diagnostic fields', async () => {
    const response = await send({
      kind: 'bug',
      body: 'Broken board',
      userId: 'spoofed',
      context: { ...context, cookies: 'secret' },
    });
    expect(response.status).toBe(201);
    const [, input, meta] = vi.mocked(createContactSubmission).mock.calls[0]!;
    expect(input.email).toBe('real@example.com');
    expect(meta.userId).toBe('verified-user');
    expect(meta.sessionId).toBe('verified-session');
    expect(meta.userAgent).toBe('Test browser');
    expect(JSON.stringify(meta.diagnostics)).not.toContain('secret');
  });
  it('rejects malformed content before persistence', async () => {
    expect((await send({ kind: 'bug', body: '', context })).status).toBe(400);
    expect(createContactSubmission).not.toHaveBeenCalled();
  });
  it('rejects failed verification before persistence', async () => {
    vi.mocked(verifyTurnstile).mockResolvedValue({ ok: false, error: 'Failed' });
    expect((await send({ kind: 'feature', body: 'More puzzles', context })).status).toBe(403);
    expect(createContactSubmission).not.toHaveBeenCalled();
  });
  it('rejects oversized requests', async () => {
    expect((await send({ kind: 'bug', body: 'x'.repeat(20000), context })).status).toBe(413);
    expect(createContactSubmission).not.toHaveBeenCalled();
  });
});
