import { describe, expect, it } from 'vitest';
import { safeNextPath } from './safe-next.js';

describe('safeNextPath', () => {
  it('allows same-origin relative paths', () => {
    expect(safeNextPath('/account')).toBe('/account');
    expect(safeNextPath('/stitch?x=1')).toBe('/stitch?x=1');
  });

  it('rejects open redirects', () => {
    expect(safeNextPath('https://evil.example')).toBe('/');
    expect(safeNextPath('//evil.example')).toBe('/');
    expect(safeNextPath('evil')).toBe('/');
    expect(safeNextPath(null, '/home')).toBe('/home');
  });
});
