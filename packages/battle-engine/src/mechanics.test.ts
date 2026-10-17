import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { MECHANICS } from './__fixtures__/mechanics/definitions.js';
import {
  runFixture,
  searchGolden,
  setupFor,
  verify,
  type MechanicsGolden,
} from './__fixtures__/mechanics/harness.js';
import { logHash } from './hash.js';
import { ENGINE_VERSION } from './version.js';

const FILE = fileURLToPath(new URL('./__fixtures__/mechanics/goldens.json', import.meta.url));
const UPDATE = process.env.SUMMIT_MECHANICS_UPDATE === '1';
const ONLY = process.env.SUMMIT_MECHANICS_ONLY?.split(',').filter(Boolean);

interface GoldenFile {
  engineVersion: string;
  fixtures: Record<string, MechanicsGolden>;
}

const read = (): GoldenFile =>
  existsSync(FILE)
    ? (JSON.parse(readFileSync(FILE, 'utf8')) as GoldenFile)
    : { engineVersion: ENGINE_VERSION, fixtures: {} };

describe.runIf(UPDATE)('mechanics fixtures (update)', () => {
  it('searches and pins a seed for every definition', { timeout: 3_600_000 }, () => {
    const golden = read();
    const fixtures: Record<string, MechanicsGolden> = {};
    const failures: string[] = [];
    for (const definition of MECHANICS) {
      const selected =
        !ONLY ||
        ONLY.some((id) => (id.endsWith('-') ? definition.id.startsWith(id) : definition.id === id));
      const keep = selected ? undefined : golden.fixtures[definition.id];
      if (keep) {
        fixtures[definition.id] = keep;
        continue;
      }
      try {
        fixtures[definition.id] = searchGolden(definition);
      } catch (error) {
        failures.push((error as Error).message);
      }
    }
    writeFileSync(
      FILE,
      `${JSON.stringify({ engineVersion: ENGINE_VERSION, fixtures }, null, 2)}\n`,
    );
    expect(failures).toEqual([]);
  });
});

describe.skipIf(UPDATE)('mechanics fixtures', () => {
  const golden = read();

  it('pins every definition and nothing else', () => {
    expect(golden.engineVersion).toBe(ENGINE_VERSION);
    expect(Object.keys(golden.fixtures).sort()).toEqual(MECHANICS.map((d) => d.id).sort());
    expect(new Set(MECHANICS.map((d) => d.id)).size).toBe(MECHANICS.length);
  });

  it.each(MECHANICS.map((d) => [d.id, d] as const))('%s', (id, definition) => {
    const pinned = golden.fixtures[id];
    expect(pinned, `run npm run summit:mechanics -- --update`).toBeDefined();
    const main = runFixture(
      setupFor(definition.sides, pinned!.seed, pinned!.aiSeed, definition.ruleset),
      definition.actions,
    );
    const variant = definition.variant
      ? runFixture(
          setupFor(definition.variant, pinned!.seed, pinned!.aiSeed, definition.ruleset),
          definition.actions,
        )
      : undefined;
    const result = verify(definition, main, variant);
    expect(result).toEqual({ matched: pinned!.matched });
    expect(logHash(main.log)).toBe(pinned!.logHash);
    expect(main.steps).toEqual(pinned!.steps);
    if (variant) expect(logHash(variant.log)).toBe(pinned!.variantHash);
    expect(pinned!.covers).toEqual(definition.covers);
  });
});
