import { afterEach, describe, expect, it, vi } from 'vitest';
import { verifyTurnstile } from './turnstile.js';

describe('verifyTurnstile', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('skips in development when secret unset', async () => {
    const res = await verifyTurnstile({ ENVIRONMENT: 'development' }, undefined, null);
    expect(res).toEqual({ ok: true });
  });

  it('fails closed outside development without secret', async () => {
    const res = await verifyTurnstile({ ENVIRONMENT: 'production' }, 'token', null);
    expect(res.ok).toBe(false);
  });

  it('rejects missing token when secret configured', async () => {
    const res = await verifyTurnstile(
      { ENVIRONMENT: 'production', TURNSTILE_SECRET_KEY: 'secret' },
      undefined,
      null,
    );
    expect(res.ok).toBe(false);
  });

  it('accepts successful siteverify', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(JSON.stringify({ success: true }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }),
      ),
    );
    const res = await verifyTurnstile(
      { ENVIRONMENT: 'production', TURNSTILE_SECRET_KEY: 'secret' },
      'tok',
      '1.2.3.4',
    );
    expect(res).toEqual({ ok: true });
  });

  it('rejects failed siteverify', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(JSON.stringify({ success: false }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }),
      ),
    );
    const res = await verifyTurnstile(
      { ENVIRONMENT: 'production', TURNSTILE_SECRET_KEY: 'secret' },
      'tok',
      null,
    );
    expect(res.ok).toBe(false);
  });
});
