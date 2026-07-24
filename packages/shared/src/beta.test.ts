import { describe, expect, it } from 'vitest';
import { activeBetaFlags, betaFlagsForTester, hasBetaFlag, type BetaFlagDef } from './beta.js';

const sample: readonly BetaFlagDef[] = [
  { id: 'a.beta', description: 'A', status: 'beta' },
  { id: 'b.public', description: 'B', status: 'public' },
  { id: 'c.retired', description: 'C', status: 'retired' },
];

describe('beta flags', () => {
  it('lists only status=beta ids', () => {
    expect(activeBetaFlags(sample)).toEqual(['a.beta']);
  });

  it('requires membership and an active flag', () => {
    expect(hasBetaFlag(false, 'a.beta', sample)).toBe(false);
    expect(hasBetaFlag(true, 'a.beta', sample)).toBe(true);
    expect(hasBetaFlag(true, 'b.public', sample)).toBe(false);
    expect(hasBetaFlag(true, 'missing', sample)).toBe(false);
  });

  it('returns empty capability list for non-testers', () => {
    expect(betaFlagsForTester(false, sample)).toEqual([]);
    expect(betaFlagsForTester(true, sample)).toEqual(['a.beta']);
  });
});
