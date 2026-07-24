type HeadersWithSetCookie = Headers & {
  getSetCookie?: () => string[];
};

/**
 * Copy Better Auth Set-Cookie headers onto a Hono response.
 * Required when calling `auth.api.getSession({ returnHeaders: true })` —
 * without this, DB session refresh never reaches the browser cookie jar.
 */
export function forwardSessionCookies(
  c: { header: (name: string, value: string, options?: { append?: boolean }) => void },
  headers: Headers | null | undefined,
): void {
  if (!headers) return;
  const withCookies = headers as HeadersWithSetCookie;
  const cookies =
    typeof withCookies.getSetCookie === 'function'
      ? withCookies.getSetCookie()
      : (() => {
          const single = headers.get('set-cookie');
          return single ? [single] : [];
        })();
  for (const cookie of cookies) {
    c.header('Set-Cookie', cookie, { append: true });
  }
}
