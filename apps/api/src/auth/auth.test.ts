import { describe, expect, it } from 'vitest';
import { createAuth } from './auth.js';
import type { ApiEnv } from '../env.js';

describe('createAuth', () => {
  it('exposes password + magic-link handler surface', () => {
    const env: ApiEnv = {
      ENVIRONMENT: 'development',
      ENABLE_ACCOUNTS: 'true',
      BETTER_AUTH_SECRET: 'test-secret-at-least-32-chars-long!!',
      WEB_ORIGIN: 'http://localhost:5173',
    };
    // Pool is unused until a request hits the DB adapter; a stub is enough for config shape.
    const auth = createAuth(env, {} as never);
    expect(auth.handler).toBeTypeOf('function');
    expect(auth.api.getSession).toBeTypeOf('function');
    expect(auth.options.emailAndPassword?.enabled).toBe(true);
    expect(auth.options.emailAndPassword?.requireEmailVerification).toBe(true);
    expect(auth.options.emailAndPassword?.revokeSessionsOnPasswordReset).toBe(true);
    expect(auth.options.baseURL).toBe('http://localhost:8787');
    expect(auth.options.plugins?.some((p) => p.id === 'magic-link')).toBe(true);
  });
});
