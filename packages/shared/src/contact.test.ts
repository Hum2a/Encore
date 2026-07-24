import { describe, expect, it } from 'vitest';
import {
  contactNotifyEmailsPutSchema,
  contactSubmitSchema,
  shortIdFromUuid,
  ticketNumberFor,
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
