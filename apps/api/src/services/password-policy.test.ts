import { afterEach, describe, expect, it, vi } from 'vitest';
import { assertPasswordAllowed, validatePasswordShape } from './password-policy.js';

describe('password policy', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('enforces min/max length', () => {
    expect(validatePasswordShape('short').ok).toBe(false);
    expect(validatePasswordShape('a'.repeat(8)).ok).toBe(true);
    expect(validatePasswordShape('a'.repeat(129)).ok).toBe(false);
  });

  it('rejects breached passwords via HIBP range mock', async () => {
    const enc = new TextEncoder();
    const digest = await crypto.subtle.digest('SHA-1', enc.encode('Password1!'));
    const hex = [...new Uint8Array(digest)]
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase();
    const suffix = hex.slice(5);
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(`${suffix}:123\nDEAD:1\n`, { status: 200 })),
    );
    const res = await assertPasswordAllowed('Password1!');
    expect(res.ok).toBe(false);
  });

  it('allows passwords not listed by HIBP mock', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('DEADBEEF:1\n', { status: 200 })),
    );
    const res = await assertPasswordAllowed('Unique-Encore-Pass-99!');
    expect(res.ok).toBe(true);
  });
});
