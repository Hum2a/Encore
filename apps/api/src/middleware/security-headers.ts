import { createMiddleware } from 'hono/factory';
import type { ApiEnv } from '../env.js';

const API_CSP = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'";

function isApiPath(path: string): boolean {
  return (
    path.startsWith('/v1/') ||
    path === '/v1' ||
    path.startsWith('/api/auth/') ||
    path === '/api/auth'
  );
}

/**
 * Baseline security headers for Worker responses.
 * SPA HTML/CSP/Cache-Control live in apps/web/public/_headers (Static Assets).
 */
export const securityHeaders = createMiddleware<{ Bindings: ApiEnv }>(async (c, next) => {
  await next();

  c.header('X-Content-Type-Options', 'nosniff');
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
  c.header('Cross-Origin-Opener-Policy', 'same-origin');

  const path = new URL(c.req.url).pathname;
  if (isApiPath(path)) {
    c.header('Cache-Control', 'no-store');
    c.header('Content-Security-Policy', API_CSP);
  }

  const envName = c.env.ENVIRONMENT ?? 'development';
  if (envName !== 'development' && c.req.url.startsWith('https:')) {
    c.header('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
});
