import { describe, expect, it, vi } from 'vitest';
import { serveStaticAsset } from './serve-static-asset.js';

describe('serveStaticAsset', () => {
  it('returns 404 no-store when ASSETS is missing', async () => {
    const res = await serveStaticAsset(new Request('https://encore.casa/assets/x.js'), undefined);
    expect(res.status).toBe(404);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
  });

  it('returns 404 no-store when SPA fallback returns HTML', async () => {
    const assets = {
      fetch: vi.fn(
        async () =>
          new Response('<!doctype html>', {
            status: 200,
            headers: { 'Content-Type': 'text/html; charset=utf-8' },
          }),
      ),
    };
    const res = await serveStaticAsset(
      new Request('https://encore.casa/assets/weave-board-OLD.js'),
      assets as unknown as Fetcher,
    );
    expect(res.status).toBe(404);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(await res.text()).toBe('Not found');
  });

  it('returns 404 when asset binding responds non-OK', async () => {
    const assets = {
      fetch: vi.fn(async () => new Response('gone', { status: 404 })),
    };
    const res = await serveStaticAsset(
      new Request('https://encore.casa/assets/missing.js'),
      assets as unknown as Fetcher,
    );
    expect(res.status).toBe(404);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
  });

  it('passes through real JS assets', async () => {
    const body = 'export default 1;';
    const assets = {
      fetch: vi.fn(
        async () =>
          new Response(body, {
            status: 200,
            headers: {
              'Content-Type': 'text/javascript',
              'Cache-Control': 'public, max-age=31536000, immutable',
            },
          }),
      ),
    };
    const res = await serveStaticAsset(
      new Request('https://encore.casa/assets/weave-board-abc.js'),
      assets as unknown as Fetcher,
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toContain('javascript');
    expect(await res.text()).toBe(body);
  });
});
