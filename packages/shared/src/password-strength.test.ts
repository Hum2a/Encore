import { describe, expect, it } from 'vitest';
import { scorePasswordStrength } from './password-strength.js';

describe('scorePasswordStrength', () => {
  it('returns empty for blank input', () => {
    expect(scorePasswordStrength('')).toEqual({ level: 'empty', score: 0, label: '' });
  });

  it('marks under 8 characters as too short', () => {
    const r = scorePasswordStrength('Abcd1!');
    expect(r.level).toBe('too_short');
    expect(r.score).toBe(1);
    expect(r.label).toBe('Too short');
  });

  it('treats bare minimum length as at least weak/fair', () => {
    const r = scorePasswordStrength('abcdefgh');
    expect(['weak', 'fair']).toContain(r.level);
    expect(r.score).toBeGreaterThanOrEqual(1);
  });

  it('caps all-digit passwords even when long', () => {
    const r = scorePasswordStrength('1234567890123456');
    expect(['weak', 'fair']).toContain(r.level);
    expect(r.level).not.toBe('strong');
  });

  it('caps repeated-character runs', () => {
    const r = scorePasswordStrength('aaaaaaaabbbb');
    expect(['weak', 'fair']).toContain(r.level);
  });

  it('scores a mixed long passphrase as good or strong', () => {
    const r = scorePasswordStrength('Encore-Unique-Passphrase-99!');
    expect(['good', 'strong']).toContain(r.level);
    expect(r.score).toBeGreaterThanOrEqual(3);
  });
});
