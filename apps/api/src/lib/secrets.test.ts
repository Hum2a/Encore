import { describe, expect, it } from 'vitest';
import { allowedOrigins, requireSigningSecrets } from './secrets.js';

describe('secrets helpers', () => {
  it('allows missing secrets in development', () => {
    expect(requireSigningSecrets({ ENVIRONMENT: 'development' }).ok).toBe(true);
  });

  it('requires SESSION_SECRET outside development', () => {
    const r = requireSigningSecrets({ ENVIRONMENT: 'production' });
    expect(r.ok).toBe(false);
  });

  it('includes localhost only in development', () => {
    expect(allowedOrigins({ ENVIRONMENT: 'production', WEB_ORIGIN: 'https://encore.casa' })).toEqual([
      'https://encore.casa',
    ]);
    expect(allowedOrigins({ ENVIRONMENT: 'development' })).toContain('http://localhost:5173');
  });
});
