import { describe, expect, it } from 'vitest';
import {
  glyphDrillFromSearchParams,
  glyphDrillPracticeUrl,
  parseGlyphDrill,
} from './glyph-drills.js';

describe('glyph drills (P02)', () => {
  it('parses drill query params', () => {
    expect(parseGlyphDrill('greens-in-3')).toBe('greens-in-3');
    expect(glyphDrillFromSearchParams(new URLSearchParams('drill=hard-only'))).toBe('hard-only');
    expect(glyphDrillFromSearchParams(new URLSearchParams())).toBeNull();
  });

  it('builds a practice URL with a fresh token', () => {
    const url = glyphDrillPracticeUrl('glyph', 'keyboard-only', 'medium');
    expect(url.startsWith('/glyph/practice?')).toBe(true);
    const qs = new URL(url, 'https://encore.casa').searchParams;
    expect(qs.get('drill')).toBe('keyboard-only');
    expect(qs.get('difficulty')).toBe('medium');
    expect(qs.get('token')).toBeTruthy();
  });
});
