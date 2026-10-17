import { describe, expect, it } from 'vitest';
import {
  contactNotifyEmailsPutSchema,
  contactSubmitSchema,
  shortIdFromUuid,
  ticketNumberFor,
  ticketSubmitSchema,
} from './contact.js';

describe('ticketNumberFor', () => {
  it('prefixes enquiry and bug', () => {
    const id = 'a1111111-1111-4111-8111-111111111111';
    expect(ticketNumberFor('enquiry', id)).toMatch(/^ENQ-[0-9A-HJKMNP-TV-Z]{6}$/);
    expect(ticketNumberFor('bug', id)).toMatch(/^BUG-[0-9A-HJKMNP-TV-Z]{6}$/);
    expect(shortIdFromUuid(id)).toHaveLength(6);
  });

  it('is stable for the same uuid', () => {
    const id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
    expect(ticketNumberFor('bug', id)).toBe(ticketNumberFor('bug', id));
  });
});

describe('contactSubmitSchema', () => {
  it('accepts a valid enquiry', () => {
    const parsed = contactSubmitSchema.parse({
      kind: 'enquiry',
      email: 'player@example.com',
      subject: 'Hello',
      body: 'I have a question about Stitch.',
    });
    expect(parsed.kind).toBe('enquiry');
  });

  it('rejects oversized body', () => {
    expect(() =>
      contactSubmitSchema.parse({
        kind: 'bug',
        email: 'a@b.co',
        subject: 'x',
        body: 'x'.repeat(5001),
      }),
    ).toThrow();
  });
});

describe('contactNotifyEmailsPutSchema', () => {
  it('caps lists at 10', () => {
    expect(() =>
      contactNotifyEmailsPutSchema.parse({
        enquiry: Array.from({ length: 11 }, (_, i) => `a${i}@ex.com`),
        bug: [],
      }),
    ).toThrow();
  });
});

const context = {
  path: '/stitch',
  gameId: 'stitch',
  language: 'en-GB',
  timezone: 'Europe/London',
  viewportWidth: 390,
  viewportHeight: 844,
  screenWidth: 390,
  screenHeight: 844,
  pixelRatio: 3,
  touchPoints: 5,
  online: true,
  colorScheme: 'light',
  reducedMotion: false,
};
describe('quick feedback', () => {
  it('accepts both kinds without identity fields', () => {
    for (const kind of ['bug', 'feature'])
      expect(ticketSubmitSchema.parse({ kind, body: ' Help ', context }).body).toBe('Help');
    expect(ticketNumberFor('feature', 'a1111111-1111-4111-8111-111111111111')).toMatch(/^FEAT-/);
  });
  it('drops arbitrary diagnostic data and spoofed identity', () => {
    const parsed = ticketSubmitSchema.parse({
      kind: 'bug',
      body: 'Help',
      userId: 'spoofed',
      context: { ...context, cookies: 'secret', storage: {} },
    });
    expect(parsed).not.toHaveProperty('userId');
    expect(parsed.context).not.toHaveProperty('cookies');
    expect(parsed.context).not.toHaveProperty('storage');
  });
  it.each(['', ' '.repeat(10), 'x'.repeat(5001)])('rejects invalid content', (body) => {
    expect(ticketSubmitSchema.safeParse({ kind: 'bug', body, context }).success).toBe(false);
  });
  it.each(['/auth?token=secret', '/stitch#secret', 'https://example.com'])(
    'rejects query strings, fragments and external URLs',
    (path) => {
      expect(
        ticketSubmitSchema.safeParse({ kind: 'bug', body: 'Help', context: { ...context, path } })
          .success,
      ).toBe(false);
    },
  );
});
