import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const here = dirname(fileURLToPath(import.meta.url));

describe('generate worker game registration', () => {
  it('includes pokeguess so daily generation does not return Unknown game', () => {
    const src = readFileSync(resolve(here, './generate.worker.ts'), 'utf8');
    expect(src).toMatch(/import \{ pokeguessGameModule \} from '@encore\/game-pokeguess'/);
    expect(src).toMatch(/pokeguess:\s*pokeguessGameModule/);
  });
});
