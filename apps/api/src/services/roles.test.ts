import { describe, expect, it } from 'vitest';
import { bootstrapRoleForEmail } from './roles.js';
import type { ApiEnv } from '../env.js';

describe('bootstrapRoleForEmail', () => {
  const env: ApiEnv = {
    ADMIN_EMAILS: 'ops@encore.casa, Admin@Example.com',
    DEVELOPER_EMAILS: 'dev@encore.casa',
  };

  it('prefers developer over admin', () => {
    expect(bootstrapRoleForEmail(env, 'dev@encore.casa')).toBe('developer');
  });

  it('matches admin emails case-insensitively', () => {
    expect(bootstrapRoleForEmail(env, 'admin@example.com')).toBe('admin');
  });

  it('returns null for ordinary users', () => {
    expect(bootstrapRoleForEmail(env, 'player@example.com')).toBeNull();
  });
});
