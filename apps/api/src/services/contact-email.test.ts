import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ApiEnv } from '../env.js';
import {
  resolveContactFrom,
  sendContactConfirm,
  sendContactStaffNotify,
} from './contact-email.js';
import type { CreatedSubmission } from './contact.js';

const sample: CreatedSubmission = {
  id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  ticketNumber: 'BUG-ABC123',
  kind: 'bug',
  email: 'player@example.com',
  name: 'Pat',
  subject: 'Broken cell',
  body: 'Tapping does nothing.',
};

describe('resolveContactFrom', () => {
  it('uses enquiry@ and bugreport@ in staging/prod', () => {
    const env: ApiEnv = { ENVIRONMENT: 'staging', EMAIL_FROM: 'Encore <hello@encore.casa>' };
    expect(resolveContactFrom(env, 'enquiry')).toBe('Encore <enquiry@encore.casa>');
    expect(resolveContactFrom(env, 'bug')).toBe('Encore <bugreport@encore.casa>');
  });

  it('uses EMAIL_FROM / sandbox in development', () => {
    expect(resolveContactFrom({ ENVIRONMENT: 'development' }, 'enquiry')).toBe(
      'Encore <onboarding@resend.dev>',
    );
    expect(
      resolveContactFrom(
        { ENVIRONMENT: 'development', EMAIL_FROM: 'Encore <dev@encore.casa>' },
        'bug',
      ),
    ).toBe('Encore <dev@encore.casa>');
  });
});

describe('contact email senders', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('notifies staff and confirms submitter from bugreport@', async () => {
    const bodies: Array<{ from: string; to: string[]; subject: string }> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body)) as {
          from: string;
          to: string[];
          subject: string;
        };
        bodies.push(body);
        return new Response('{"id":"re_1"}', { status: 200 });
      }),
    );

    const env: ApiEnv = { ENVIRONMENT: 'staging', RESEND_API_KEY: 're_test' };
    await expect(sendContactStaffNotify(env, sample, ['ops@example.com'])).resolves.toBe('sent');
    await expect(sendContactConfirm(env, sample)).resolves.toBe('sent');

    expect(bodies[0]?.from).toBe('Encore <bugreport@encore.casa>');
    expect(bodies[0]?.to).toEqual(['ops@example.com']);
    expect(bodies[0]?.subject).toContain('BUG-ABC123');
    expect(bodies[1]?.to).toEqual(['player@example.com']);
    expect(bodies[1]?.subject).toContain('BUG-ABC123');
  });

  it('skips staff notify when To list is empty', async () => {
    const env: ApiEnv = { ENVIRONMENT: 'staging', RESEND_API_KEY: 're_test' };
    await expect(sendContactStaffNotify(env, sample, [])).resolves.toBe('skipped');
  });
});
