import { describe, expect, it } from 'vitest';
import app from './index.js';

describe('@encore/api', () => {
  it('GET /v1/healthz returns ok', async () => {
    const res = await app.request('/v1/healthz', {}, {});
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ ok: true });
  });

  it('POST /v1/session returns 503 without DATABASE_URL', async () => {
    const res = await app.request('/v1/session', { method: 'POST' }, {});
    expect(res.status).toBe(503);
  });

  it('GET /v1/stats/:game returns 503 without DATABASE_URL', async () => {
    const res = await app.request('/v1/stats/stub', {}, {});
    expect(res.status).toBe(503);
  });
});
