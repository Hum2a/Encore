import { describe, expect, it } from 'vitest';

/** Contract shape for GDPR / account export bundles (staff + self-serve). */
function exportShape(bundle: Record<string, unknown>) {
  return {
    hasUser: Boolean(bundle.user),
    hasSessions: Array.isArray(bundle.sessions),
    hasAccounts: Array.isArray(bundle.accounts),
    hasPlays: Array.isArray(bundle.plays),
    omitsPassword:
      !('password' in (bundle.user as object)) && !JSON.stringify(bundle).includes('"password":'),
  };
}

describe('account export contract', () => {
  it('expects identity fields without secrets', () => {
    const sample = {
      user: { id: 'u1', email: 'a@b.c', name: 'A', role: 'user' },
      sessions: [],
      accounts: [{ provider_id: 'credential', account_id: 'a@b.c' }],
      plays: [],
      streaks: [],
      emailEvents: [],
      analytics: {},
    };
    expect(exportShape(sample)).toEqual({
      hasUser: true,
      hasSessions: true,
      hasAccounts: true,
      hasPlays: true,
      omitsPassword: true,
    });
  });
});
