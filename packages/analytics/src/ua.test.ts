import { describe, expect, it } from 'vitest';
import { parseUserAgent } from './ua.js';

describe('parseUserAgent', () => {
  it('parses desktop chrome on windows', () => {
    expect(
      parseUserAgent(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      ),
    ).toEqual({ os: 'Windows', browser: 'Chrome' });
  });

  it('parses iphone safari', () => {
    expect(
      parseUserAgent(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
      ),
    ).toEqual({ os: 'iOS', browser: 'Safari' });
  });

  it('handles empty', () => {
    expect(parseUserAgent('')).toEqual({ os: null, browser: null });
    expect(parseUserAgent(null)).toEqual({ os: null, browser: null });
  });
});
