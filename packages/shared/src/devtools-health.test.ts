import { describe, expect, it } from 'vitest';
import {
  DEVTOOLS_HEALTH_CATALOG,
  googleOauthConfigStatus,
  secretLengthBand,
  summarizeHealthResults,
  turnstileDummyProbeStatus,
  type HealthCheckResult,
} from './devtools-health.js';

describe('devtools health helpers', () => {
  it('has unique catalog ids', () => {
    const ids = DEVTOOLS_HEALTH_CATALOG.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('maps google oauth config', () => {
    expect(googleOauthConfigStatus(undefined, undefined).status).toBe('skip');
    expect(googleOauthConfigStatus('id', 'secret').status).toBe('pass');
    expect(googleOauthConfigStatus('id', undefined).status).toBe('fail');
    expect(googleOauthConfigStatus(undefined, 'secret').status).toBe('fail');
  });

  it('accepts expected turnstile dummy errors', () => {
    expect(
      turnstileDummyProbeStatus(true, ['invalid-input-response']).status,
    ).toBe('pass');
    expect(turnstileDummyProbeStatus(true, ['invalid-input-secret']).status).toBe('fail');
    expect(turnstileDummyProbeStatus(false, []).status).toBe('fail');
  });

  it('bands secret lengths without echoing values', () => {
    expect(secretLengthBand(undefined)).toBe('missing');
    expect(secretLengthBand('short')).toBe('short');
    expect(secretLengthBand('a'.repeat(32))).toBe('ok');
  });

  it('summarizes results', () => {
    const results: HealthCheckResult[] = [
      { id: 'a', label: 'A', status: 'pass', ms: 1 },
      { id: 'b', label: 'B', status: 'warn', ms: 1 },
      { id: 'c', label: 'C', status: 'fail', ms: 1 },
      { id: 'd', label: 'D', status: 'skip', ms: 1 },
    ];
    expect(summarizeHealthResults(results)).toEqual({
      pass: 1,
      warn: 1,
      fail: 1,
      skip: 1,
    });
  });
});
