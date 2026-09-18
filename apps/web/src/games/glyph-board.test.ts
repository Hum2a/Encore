import { describe, expect, it } from 'vitest';
import { glyphRejectCopy } from './glyph-copy.js';

describe('glyphRejectCopy', () => {
  it('names the common reject reasons', () => {
    expect(glyphRejectCopy('short', 5)).toBe('Need 5 letters');
    expect(glyphRejectCopy('unknown')).toBe('Not in word list');
    expect(glyphRejectCopy('hard')).toBe('Hard mode: reuse revealed letters');
    expect(glyphRejectCopy(null)).toBe('That guess was not accepted.');
  });
});
