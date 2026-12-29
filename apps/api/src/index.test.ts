import { describe, expect, it } from 'vitest';
import app from './index.js';

describe('@encore/api', () => {
  it('GET /v1/healthz returns ok', async () => {
    const res = await app.request('/v1/healthz', {}, {});
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ ok: true });
  });

  it('GET /v1/healthz sets no-store and baseline security headers', async () => {
    const res = await app.request(
      'https://encore.casa/v1/healthz',
      {},
      {
        ENVIRONMENT: 'production',
      },
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(res.headers.get('Referrer-Policy')).toBe('strict-origin-when-cross-origin');
    expect(res.headers.get('Cross-Origin-Opener-Policy')).toBe('same-origin');
    expect(res.headers.get('Content-Security-Policy')).toContain("default-src 'none'");
    expect(res.headers.get('Strict-Transport-Security')).toBe(
      'max-age=31536000; includeSubDomains',
    );
  });

  it('does not send HSTS in development', async () => {
    const res = await app.request(
      'https://encore.casa/v1/healthz',
      {},
      {
        ENVIRONMENT: 'development',
      },
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('Strict-Transport-Security')).toBeNull();
  });

  it('POST /v1/session returns 503 without DATABASE_URL', async () => {
    const res = await app.request(
      '/v1/session',
      {
        method: 'POST',
        headers: {
          'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0 Safari/537.36',
        },
      },
      {},
    );
    expect(res.status).toBe(503);
  });

  it('GET /v1/stats/:game returns 503 without DATABASE_URL', async () => {
    const res = await app.request('/v1/stats/stub', {}, {});
    expect(res.status).toBe(503);
  });
});
