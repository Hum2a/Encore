import { describe, expect, it } from 'vitest';
import {
  BILLING_PORTAL_ERROR,
  CLAIM_ONCE_WARNING,
  DELETE_GRACE_CHECKLIST,
  EXPORT_FILE_CONTENTS,
  GENERATE_MORE_UNLOCKS,
  LAST_AUTH_METHOD_KEY,
  PASSWORD_METER_NOTE,
  SIGNED_OUT_PREMIUM,
  deviceLabelFromUserAgent,
  formatLastSeen,
  lastAuthMethodCopy,
  lastSyncedCopy,
  lockoutWaitCopy,
  magicInboxCopy,
  magicResendLabel,
  parseLastAuthMethod,
  readLastAuthMethod,
  revokeDeviceConfirm,
  thisDeviceSessionId,
  trialDaysRemaining,
  trialRemainingLabel,
  writeLastAuthMethod,
} from './account-day.js';

describe('account-day copy', () => {
  it('remembers only known sign-in methods on this browser', () => {
    const bag = new Map<string, string>();
    const storage = {
      getItem: (key: string) => bag.get(key) ?? null,
      setItem: (key: string, value: string) => {
        bag.set(key, value);
      },
    };
    expect(parseLastAuthMethod('sms')).toBeNull();
    writeLastAuthMethod(storage, 'magic');
    expect(bag.get(LAST_AUTH_METHOD_KEY)).toBe('magic');
    expect(readLastAuthMethod(storage)).toBe('magic');
    expect(lastAuthMethodCopy('magic')).toBe('Last sign-in on this browser used a magic link.');
    expect(lastAuthMethodCopy('password')).not.toMatch(/server/i);
  });

  it('names the typed inbox and a resend cooldown', () => {
    expect(magicInboxCopy('  ada@example.com ')).toContain('ada@example.com');
    expect(magicInboxCopy('ada@example.com')).toContain('same inbox');
    expect(magicResendLabel(12, false)).toBe('Resend available in 12s');
    expect(magicResendLabel(0, true)).toBe('Sending…');
    expect(magicResendLabel(0, false)).toBe('Resend magic link');
  });

  it('describes a local password meter and leaves rules unchanged', () => {
    expect(PASSWORD_METER_NOTE).toMatch(/length and variety/i);
    expect(PASSWORD_METER_NOTE).toMatch(/server/i);
    expect(PASSWORD_METER_NOTE).toMatch(/No extra password rules/);
  });

  it('tells a locked-out person to wait without naming a field', () => {
    const copy = lockoutWaitCopy('Too many attempts. Try again later.');
    expect(copy).toBe('Wait a few minutes, then try again.');
    expect(copy).not.toMatch(/email|password|user agent/i);
    expect(lockoutWaitCopy('Invalid email or password.')).toBeNull();
  });

  it('lists export contents and grace-period allowances', () => {
    expect(EXPORT_FILE_CONTENTS.join(' ')).toMatch(/Plays and streaks/);
    expect(EXPORT_FILE_CONTENTS.join(' ')).not.toMatch(/password|token|secret/i);
    expect(DELETE_GRACE_CHECKLIST[0]).toMatch(/contact support during the grace period/i);
    expect(DELETE_GRACE_CHECKLIST.join(' ')).not.toMatch(/\d+ days/);
  });

  it('warns that guest claim runs once', () => {
    expect(CLAIM_ONCE_WARNING).toMatch(/once/);
    expect(CLAIM_ONCE_WARNING).not.toMatch(/\d+ board/);
  });

  it('counts trial days from an existing end time', () => {
    const now = Date.parse('2026-10-16T00:00:00.000Z');
    expect(trialDaysRemaining('2026-10-17T12:00:00.000Z', now)).toBe(2);
    expect(trialDaysRemaining('2026-10-16T01:00:00.000Z', now)).toBe(1);
    expect(trialDaysRemaining('2026-10-15T00:00:00.000Z', now)).toBe(0);
    expect(trialDaysRemaining('nope', now)).toBeNull();
    expect(trialRemainingLabel(1)).toBe('1 day left in your trial.');
    expect(trialRemainingLabel(3)).toBe('3 days left in your trial.');
  });

  it('keeps billing, premium, and sync copy free of payment jargon', () => {
    expect(BILLING_PORTAL_ERROR).toBe('We could not open the billing page. Try again.');
    expect(BILLING_PORTAL_ERROR.toLowerCase()).not.toContain('stripe');
    expect(GENERATE_MORE_UNLOCKS).toMatch(/endless random catalogue puzzles/);
    expect(SIGNED_OUT_PREMIUM).toContain('£1.99/month');
    expect(SIGNED_OUT_PREMIUM).toMatch(/7 days free/);
    expect(SIGNED_OUT_PREMIUM).toMatch(/stay free/);
    const seen = formatLastSeen('2026-10-16T15:04:00.000Z');
    expect(seen.startsWith('Last seen ')).toBe(true);
    expect(seen).not.toBe('Last seen 2026-10-16T15:04:00.000Z');
    expect(lastSyncedCopy(null)).toMatch(/Not synced/);
    expect(lastSyncedCopy('2026-10-16T15:04:00.000Z')).toMatch(/^Last synced /);
  });

  it('names a device for revoke and badges the newest matching session', () => {
    const chrome = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0 Safari/537.36';
    expect(deviceLabelFromUserAgent(chrome)).toBe('Chrome on Windows');
    expect(deviceLabelFromUserAgent(null)).toBe('Unknown device');
    expect(revokeDeviceConfirm('Chrome on Windows')).toBe(
      'Revoke Chrome on Windows? That signs this device out.',
    );
    const id = thisDeviceSessionId(
      [
        { id: 'old', userAgent: chrome, updatedAt: '2026-10-01T00:00:00.000Z' },
        { id: 'new', userAgent: chrome.slice(0, 160), updatedAt: '2026-10-16T00:00:00.000Z' },
        {
          id: 'other',
          userAgent: 'Mozilla/5.0 (Macintosh) Firefox/120.0',
          updatedAt: '2026-10-20T00:00:00.000Z',
        },
      ],
      chrome,
    );
    expect(id).toBe('new');
  });
});
