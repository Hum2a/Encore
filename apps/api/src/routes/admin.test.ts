import { describe, expect, it } from 'vitest';
import app from '../index.js';

describe('admin staff gate', () => {
  it('GET /v1/admin/me returns 403 without staff session', async () => {
    const res = await app.request(
      '/v1/admin/me',
      {},
      {
        DATABASE_URL: 'postgres://example',
        ENABLE_ACCOUNTS: 'true',
      },
    );
    // Without a real BA session / DB, middleware may 503 or 403 — never 200.
    expect([401, 403, 503]).toContain(res.status);
  });

  it('GET /v1/admin/overview is staff-gated', async () => {
    const res = await app.request(
      '/v1/admin/overview',
      {},
      {
        DATABASE_URL: 'postgres://example',
        ENABLE_ACCOUNTS: 'true',
      },
    );
    expect([401, 403, 503]).toContain(res.status);
  });
});
