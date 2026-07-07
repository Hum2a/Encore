import { describe, expect, it } from 'vitest';
import app from './index.js';

const env = { SESSION_SECRET: 'test-session-secret' };

describe('@encore/api', () => {
  it('GET /v1/healthz returns ok', async () => {
    const res = await app.request('/v1/healthz', {}, env);
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ ok: true });
  });

  it('POST /v1/session mints a signed cookie', async () => {
    const res = await app.request('/v1/session', { method: 'POST' }, env);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { sessionId: string; createdAt: string };
    expect(body.sessionId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    );
    expect(body.createdAt).toBeTruthy();
    const cookie = res.headers.get('set-cookie');
    expect(cookie).toContain('encore_session=');
    expect(cookie).toContain('HttpOnly');
  });

  it('POST /v1/session reuses a valid cookie', async () => {
    const first = await app.request('/v1/session', { method: 'POST' }, env);
    const cookie = first.headers.get('set-cookie') ?? '';
    const match = cookie.match(/encore_session=([^;]+)/);
    expect(match).toBeTruthy();

    const second = await app.request(
      '/v1/session',
      {
        method: 'POST',
        headers: { Cookie: `encore_session=${match![1]}` },
      },
      env,
    );
    expect(second.status).toBe(200);
    const body = (await second.json()) as { sessionId: string };
    const firstBody = (await first.json()) as { sessionId: string };
    expect(body.sessionId).toBe(firstBody.sessionId);
    expect(second.headers.get('set-cookie')).toBeNull();
  });

  it('GET /v1/stats/:game requires session', async () => {
    const res = await app.request('/v1/stats/stub', {}, env);
    expect(res.status).toBe(401);
  });

  it('GET /v1/stats/:game returns stub stats when authed', async () => {
    const session = await app.request('/v1/session', { method: 'POST' }, env);
    const cookie = session.headers.get('set-cookie') ?? '';
    const match = cookie.match(/encore_session=([^;]+)/);

    const res = await app.request(
      '/v1/stats/stub',
      { headers: { Cookie: `encore_session=${match![1]}` } },
      env,
    );
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toMatchObject({
      gameId: 'stub',
      plays: 0,
      wins: 0,
      currentStreak: 0,
    });
  });

  it('GET /v1/archive/:game returns empty entries when authed', async () => {
    const session = await app.request('/v1/session', { method: 'POST' }, env);
    const cookie = session.headers.get('set-cookie') ?? '';
    const match = cookie.match(/encore_session=([^;]+)/);

    const res = await app.request(
      '/v1/archive/stub',
      { headers: { Cookie: `encore_session=${match![1]}` } },
      env,
    );
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ gameId: 'stub', entries: [] });
  });
});
