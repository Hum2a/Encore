import { describe, expect, it } from 'vitest';
import {
  canAccessAdminPanel,
  canAssignRole,
  isRole,
  isRoleElevation,
  isStaff,
  parseRole,
  roleAtLeast,
} from './roles.js';

describe('roles', () => {
  it('parses known roles and defaults unknown to user', () => {
    expect(parseRole('admin')).toBe('admin');
    expect(parseRole('developer')).toBe('developer');
    expect(parseRole('nope')).toBe('user');
    expect(isRole('user')).toBe(true);
    expect(isRole('super')).toBe(false);
  });

  it('gates admin panel to admin and developer', () => {
    expect(canAccessAdminPanel('user')).toBe(false);
    expect(canAccessAdminPanel('admin')).toBe(true);
    expect(canAccessAdminPanel('developer')).toBe(true);
    expect(isStaff('admin')).toBe(true);
    expect(isStaff('user')).toBe(false);
  });

  it('ranks privileges and assignment matrix', () => {
    expect(roleAtLeast('developer', 'admin')).toBe(true);
    expect(roleAtLeast('admin', 'developer')).toBe(false);
    expect(isRoleElevation('user', 'admin')).toBe(true);
    expect(isRoleElevation('developer', 'admin')).toBe(false);
    expect(canAssignRole('admin', 'admin')).toBe(true);
    expect(canAssignRole('admin', 'developer')).toBe(false);
    expect(canAssignRole('developer', 'developer')).toBe(true);
  });
});
