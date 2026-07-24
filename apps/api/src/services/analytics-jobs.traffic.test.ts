import { describe, expect, it } from 'vitest';
import {
  formatTrafficAlertEmail,
  resolveTrafficAlertTo,
  resolveTrafficEmailFrom,
} from './analytics-jobs.js';
import type { NewVisitorTrafficAlert } from './analytics-admin.js';

describe('traffic alert email helpers', () => {
  it('resolves from-address to traffic@ by default', () => {
    expect(resolveTrafficEmailFrom({})).toBe('Encore Traffic <traffic@encore.casa>');
    expect(resolveTrafficEmailFrom({ EMAIL_FROM_TRAFFIC: 'Encore Traffic <custom@encore.casa>' })).toBe(
      'Encore Traffic <custom@encore.casa>',
    );
  });

  it('prefers TRAFFIC_ALERT_EMAIL over ANALYTICS_ALERT_EMAIL', () => {
    expect(
      resolveTrafficAlertTo({
        TRAFFIC_ALERT_EMAIL: 'traffic-ops@encore.casa',
        ANALYTICS_ALERT_EMAIL: 'ops@encore.casa',
      }),
    ).toBe('traffic-ops@encore.casa');
    expect(resolveTrafficAlertTo({ ANALYTICS_ALERT_EMAIL: 'ops@encore.casa' })).toBe(
      'ops@encore.casa',
    );
    expect(resolveTrafficAlertTo({})).toBeUndefined();
  });

  it('formats a single digest for many visitors', () => {
    const alert: NewVisitorTrafficAlert = {
      fire: true,
      newCount: 3,
      since: '2026-07-24T12:00:00.000Z',
      sample: [
        {
          id: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
          firstSeenAt: '2026-07-24T12:30:00.000Z',
          geoCountry: 'GB',
          deviceClass: 'mobile',
        },
      ],
      topCountries: [{ country: 'GB', count: 2 }],
      topDevices: [{ device: 'mobile', count: 3 }],
    };
    const { subject, text } = formatTrafficAlertEmail(alert, 'https://encore.casa/admin/product');
    expect(subject).toBe('[Encore] 3 new visitors');
    expect(text).toContain('3 new visitors since');
    expect(text).toContain('GB: 2');
    expect(text).toContain('mobile: 3');
    expect(text).toContain('https://encore.casa/admin/product');
    expect(text).not.toMatch(/\d+\.\d+\.\d+\.\d+/);
  });

  it('singular subject for one visitor', () => {
    const alert: NewVisitorTrafficAlert = {
      fire: true,
      newCount: 1,
      since: '2026-07-24T12:00:00.000Z',
      sample: [],
      topCountries: [],
      topDevices: [],
    };
    expect(formatTrafficAlertEmail(alert, 'https://encore.casa/admin/product').subject).toBe(
      '[Encore] 1 new visitor',
    );
  });
});
