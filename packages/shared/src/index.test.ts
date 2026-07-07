import { describe, expect, it } from 'vitest';
import { VERSION } from './index';

describe('@encore/shared', () => {
  it('exports a version constant', () => {
    expect(VERSION).toBe('0.0.0');
  });
});
