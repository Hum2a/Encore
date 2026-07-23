import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ApiEnv } from '../env.js';
import {
  resolveEmailFrom,
  sendMagicLinkEmail,
  sendPasswordResetEmail,
  sendVerificationEmail,
} from './email.js';

describe('resolveEmailFrom', () => {
  it('uses dedicated @encore.casa addresses in staging/prod', () => {
    const env: ApiEnv = {
      ENVIRONMENT: 'staging',
      EMAIL_FROM: 'Encore <hello@encore.casa>',
    };
    expect(resolveEmailFrom(env, 'magic')).toBe('Encore <magic@encore.casa>');
    expect(resolveEmailFrom(env, 'verify')).toBe('Encore <verify@encore.casa>');
    expect(resolveEmailFrom(env, 'reset')).toBe('Encore <reset@encore.casa>');
  });

  it('honors per-kind overrides', () => {
    const env: ApiEnv = {
      ENVIRONMENT: 'production',
      EMAIL_FROM_MAGIC: 'Encore <custom-magic@encore.casa>',
      EMAIL_FROM_VERIFY: 'Encore <custom-verify@encore.casa>',
      EMAIL_FROM_RESET: 'Encore <custom-reset@encore.casa>',
    };
    expect(resolveEmailFrom(env, 'magic')).toBe('Encore <custom-magic@encore.casa>');
    expect(resolveEmailFrom(env, 'verify')).toBe('Encore <custom-verify@encore.casa>');
    expect(resolveEmailFrom(env, 'reset')).toBe('Encore <custom-reset@encore.casa>');
  });

  it('uses onboarding sandbox in local development by default', () => {
    expect(resolveEmailFrom({ ENVIRONMENT: 'development' }, 'magic')).toBe(
      'Encore <onboarding@resend.dev>',
    );
  });
});

describe('auth email senders', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('posts to Resend with the correct from per kind', async () => {
    const bodies: Array<{ from: string; subject: string }> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body)) as { from: string; subject: string };
        bodies.push({ from: body.from, subject: body.subject });
        return new Response('{}', { status: 200 });
      }),
    );

    const env: ApiEnv = {
      ENVIRONMENT: 'staging',
      RESEND_API_KEY: 're_test',
    };

    await expect(
      sendMagicLinkEmail(env, 'player@example.com', 'https://example.com/magic'),
    ).resolves.toBe('sent');
    await expect(
      sendVerificationEmail(env, 'player@example.com', 'https://example.com/verify'),
    ).resolves.toBe('sent');
    await expect(
      sendPasswordResetEmail(env, 'player@example.com', 'https://example.com/reset'),
    ).resolves.toBe('sent');

    expect(bodies.map((b) => b.from)).toEqual([
      'Encore <magic@encore.casa>',
      'Encore <verify@encore.casa>',
      'Encore <reset@encore.casa>',
    ]);
    expect(bodies.every((b) => b.subject.length > 0)).toBe(true);
  });

  it('fails closed in non-dev without RESEND_API_KEY', async () => {
    const env: ApiEnv = { ENVIRONMENT: 'staging' };
    await expect(
      sendMagicLinkEmail(env, 'player@example.com', 'https://example.com/magic'),
    ).resolves.toBe('failed');
  });
});
