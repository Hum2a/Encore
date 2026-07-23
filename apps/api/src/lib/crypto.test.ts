import { describe, expect, it } from 'vitest';
import { signValue, timingSafeEqualBytes, verifySignedValue } from './crypto.js';

describe('crypto', () => {
  it('timingSafeEqualBytes rejects different lengths and values', () => {
    expect(timingSafeEqualBytes(new Uint8Array([1, 2]), new Uint8Array([1]))).toBe(false);
    expect(timingSafeEqualBytes(new Uint8Array([1, 2]), new Uint8Array([1, 3]))).toBe(false);
    expect(timingSafeEqualBytes(new Uint8Array([1, 2]), new Uint8Array([1, 2]))).toBe(true);
  });

  it('round-trips signed cookies with constant-time verify', async () => {
    const secret = 'test-secret-value';
    const sig = await signValue('session-id', secret);
    await expect(verifySignedValue(`session-id.${sig}`, secret)).resolves.toBe('session-id');
    await expect(verifySignedValue(`session-id.${sig.slice(0, -1)}a`, secret)).resolves.toBeNull();
    await expect(verifySignedValue('session-id', secret)).resolves.toBeNull();
  });
});
