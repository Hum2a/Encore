import { describe, expect, it, vi } from 'vitest';
import { forwardSessionCookies } from './forward-session-cookies.js';

describe('forwardSessionCookies', () => {
  it('appends each Set-Cookie from Headers.getSetCookie()', () => {
    const header = vi.fn();
    const headers = new Headers();
    headers.append('Set-Cookie', 'better-auth.session_token=abc; Path=/; HttpOnly');
    headers.append('Set-Cookie', 'better-auth.session_data=xyz; Path=/');

    forwardSessionCookies({ header }, headers);

    expect(header).toHaveBeenCalledTimes(2);
    expect(header).toHaveBeenNthCalledWith(
      1,
      'Set-Cookie',
      'better-auth.session_token=abc; Path=/; HttpOnly',
      { append: true },
    );
    expect(header).toHaveBeenNthCalledWith(
      2,
      'Set-Cookie',
      'better-auth.session_data=xyz; Path=/',
      { append: true },
    );
  });

  it('no-ops when headers are missing or empty', () => {
    const header = vi.fn();
    forwardSessionCookies({ header }, undefined);
    forwardSessionCookies({ header }, null);
    forwardSessionCookies({ header }, new Headers());
    expect(header).not.toHaveBeenCalled();
  });
});
