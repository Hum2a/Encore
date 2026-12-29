import { describe, expect, it } from 'vitest';
import app from '../index.js';
import { detectBot } from './bot-guard.js';

const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const GOOGLEBOT_UA =
  'Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';

describe('detectBot', () => {
  it('flags Googlebot by user agent', () => {
    expect(
      detectBot(
        new Request('https://encore.casa/v1/session', { headers: { 'user-agent': GOOGLEBOT_UA } }),
      ).bot,
    ).toBe(true);
  });

  it('flags Cloudflare verified bots', () => {
    const req = new Request('https://encore.casa/v1/plays', {
      headers: { 'user-agent': BROWSER_UA },
    }) as Request & {
      cf?: { botManagement?: { verifiedBot?: boolean } };
    };
    req.cf = { botManagement: { verifiedBot: true } };
    expect(detectBot(req)).toEqual({ bot: true, reason: 'cf_verified_bot' });
  });

  it('lets a normal browser through', () => {
    expect(
      detectBot(
        new Request('https://encore.casa/v1/session', { headers: { 'user-agent': BROWSER_UA } }),
      ).bot,
    ).toBe(false);
  });
});

describe('early bot rejection', () => {
  it('answers Googlebot on POST /v1/session with 204 before the database check', async () => {
    const res = await app.request(
      '/v1/session',
      { method: 'POST', headers: { 'user-agent': GOOGLEBOT_UA } },
      {},
    );
    expect(res.status).toBe(204);
  });

  it('answers Googlebot on POST /v1/plays with 204 before the database check', async () => {
    const res = await app.request(
      '/v1/plays',
      {
        method: 'POST',
        headers: { 'user-agent': GOOGLEBOT_UA, 'content-type': 'application/json' },
        body: '{}',
      },
      {},
    );
    expect(res.status).toBe(204);
  });

  it('answers Googlebot on POST /v1/analytics/ingest with a schema-valid 200 so the client does not retry', async () => {
    const res = await app.request(
      '/v1/analytics/ingest',
      {
        method: 'POST',
        headers: { 'user-agent': GOOGLEBOT_UA, 'content-type': 'application/json' },
        body: '{}',
      },
      {},
    );
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toMatchObject({ ok: true, accepted: 0 });
  });

  it('still reaches the database check for a normal browser session', async () => {
    const res = await app.request(
      '/v1/session',
      { method: 'POST', headers: { 'user-agent': BROWSER_UA } },
      {},
    );
    expect(res.status).toBe(503);
  });
});
