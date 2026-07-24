import { describe, expect, it } from 'vitest';
import { bootstrapBetaForEmail, betaCapability } from './beta.js';
import type { ApiEnv } from '../env.js';

describe('bootstrapBetaForEmail', () => {
  const env: ApiEnv = {
    BETA_TESTER_EMAILS: 'beta@encore.casa, Tester@Example.com',
  };

  it('matches emails case-insensitively', () => {
    expect(bootstrapBetaForEmail(env, 'tester@example.com')).toBe(true);
    expect(bootstrapBetaForEmail(env, 'beta@encore.casa')).toBe(true);
  });

  it('returns false for ordinary users', () => {
    expect(bootstrapBetaForEmail(env, 'player@example.com')).toBe(false);
  });

  it('does not treat staff role lists as beta', () => {
    const staffEnv: ApiEnv = {
      ADMIN_EMAILS: 'ops@encore.casa',
      DEVELOPER_EMAILS: 'dev@encore.casa',
    };
    expect(bootstrapBetaForEmail(staffEnv, 'ops@encore.casa')).toBe(false);
    expect(bootstrapBetaForEmail(staffEnv, 'dev@encore.casa')).toBe(false);
  });
});

describe('betaCapability', () => {
  it('exposes empty flags for non-testers', () => {
    expect(betaCapability(false)).toEqual({ isBetaTester: false, betaFlags: [] });
  });
});
