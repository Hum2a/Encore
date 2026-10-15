import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const srcDir = dirname(fileURLToPath(import.meta.url));
const IMPORT =
  /(?:import|export)\s[^'"]*?from\s*['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g;

/** Every module specifier reachable from an entry through relative imports. */
function reachable(entry: string): { files: Set<string>; packages: Set<string> } {
  const files = new Set<string>();
  const packages = new Set<string>();
  const visit = (file: string) => {
    if (files.has(file)) return;
    files.add(file);
    for (const match of readFileSync(file, 'utf8').matchAll(IMPORT)) {
      const spec = (match[1] ?? match[2])!;
      if (spec.includes('${')) {
        continue; // a template string, not an import
      } else if (!spec.startsWith('.')) {
        packages.add(spec);
      } else if (!spec.endsWith('.json')) {
        visit(resolve(dirname(file), spec.replace(/\.js$/, '.ts')));
      }
    }
  };
  visit(entry);
  return { files, packages };
}

describe('import boundary', () => {
  it('the browser-safe entry never reaches the simulator or Node tooling', () => {
    const { files, packages } = reachable(join(srcDir, 'index.ts'));
    expect([...packages].sort()).toEqual([
      '#summit-content',
      '@encore/battle-engine',
      '@encore/engine-core',
      'zod',
    ]);
    expect([...files].filter((f) => /[\\/](node|compiler)[\\/]/.test(f))).toEqual([]);
  });

  it('the node entry is where the full simulator lives', () => {
    expect(reachable(join(srcDir, 'node', 'index.ts')).packages).toContain('@pkmn/sim');
  });
});
