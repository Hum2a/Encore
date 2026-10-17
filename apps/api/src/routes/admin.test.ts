import { describe, expect, it } from 'vitest';
import app from '../index.js';

describe('admin staff gate', () => {
  it.each([
    ['GET', '/v1/admin/summit/dex'],
    ['GET', '/v1/admin/summit/smogon-sets'],
    ['POST', '/v1/admin/summit/pool-drafts/gaps'],
    ['GET', '/v1/admin/summit/pool-drafts'],
    ['GET', '/v1/admin/summit/pool-drafts/11111111-1111-4111-8111-111111111111'],
    ['POST', '/v1/admin/summit/pool-drafts'],
    ['POST', '/v1/admin/summit/pool-drafts/11111111-1111-4111-8111-111111111111/submit'],
  ])('%s %s requires staff', async (method, path) => {
    const res = await app.request(
      path,
      { method },
      { DATABASE_URL: 'postgres://example', ENABLE_ACCOUNTS: 'true' },
    );
    expect([401, 403, 503]).toContain(res.status);
  });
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
