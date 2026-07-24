import { describe, expect, it } from 'vitest';

/** Mirrors resolve order in analytics-ingest (body → cookie → mint). */
function resolveVisitorId(
  bodyVisitorId: string | undefined,
  cookieVisitorId: string | null | undefined,
): string | undefined {
  const UUID_RE =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if (bodyVisitorId && UUID_RE.test(bodyVisitorId)) return bodyVisitorId;
  if (cookieVisitorId && UUID_RE.test(cookieVisitorId)) return cookieVisitorId;
  return undefined;
}

describe('resolveVisitorId', () => {
  const a = '11111111-1111-4111-8111-111111111111';
  const b = '22222222-2222-4222-8222-222222222222';

  it('prefers body over cookie', () => {
    expect(resolveVisitorId(a, b)).toBe(a);
  });

  it('falls back to cookie when body missing', () => {
    expect(resolveVisitorId(undefined, a)).toBe(a);
  });

  it('rejects invalid body and uses cookie', () => {
    expect(resolveVisitorId('not-a-uuid', a)).toBe(a);
  });

  it('returns undefined when neither valid', () => {
    expect(resolveVisitorId(undefined, null)).toBeUndefined();
  });
});
