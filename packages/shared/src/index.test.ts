import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { VERSION } from './index';

const pkgVersion = JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
).version;

describe('@encore/shared', () => {
  it('VERSION matches package.json', () => {
    expect(VERSION).toBe(pkgVersion);
  });
});
