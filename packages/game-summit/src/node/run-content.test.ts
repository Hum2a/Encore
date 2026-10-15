import {
  cpSync,
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { runContentCompiler, type RunContentOptions } from './run-content.js';

const packageDir = fileURLToPath(new URL('../../', import.meta.url)).replace(/[\\/]$/, '');
let dir: string;

/** Authored .ts modules load from the real package (their tmp copies are identical). */
const importModule = (abs: string) =>
  import(pathToFileURL(join(packageDir, abs.slice(dir.length + 1))).href);
const run = (options: Partial<RunContentOptions> = {}) =>
  runContentCompiler({
    packageDir: dir,
    mode: 'write',
    date: '2026-10-13',
    importModule,
    ...options,
  });
const poolPath = () => join(dir, 'content', 'pools', 'gen3-classic.txt');
const generated = (file: string) => join(dir, 'src', 'generated', file);

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'summit-content-'));
  cpSync(join(packageDir, 'content'), join(dir, 'content'), { recursive: true });
  cpSync(join(packageDir, 'src', 'generated'), join(dir, 'src', 'generated'), { recursive: true });
  cpSync(
    join(packageDir, 'src', 'mechanics-coverage.json'),
    join(dir, 'src', 'mechanics-coverage.json'),
  );
  cpSync(join(packageDir, 'content-changelog.md'), join(dir, 'content-changelog.md'));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe('summit:content freeze', () => {
  it('is a no-op on unchanged sources (the committed output is current)', async () => {
    const result = await run({ mode: 'check' });
    expect(result.errors).toEqual([]);
    expect(result.ok).toBe(true);
    expect(result.written).toEqual([]);
    expect(result.unchanged).toEqual(
      expect.arrayContaining([
        'src/generated/pool-gen3-classic-v1.json',
        'src/generated/trainer-red-v1.json',
        'src/generated/location-mt-silver-v1.json',
        'src/generated/challenge-summit-v1.json',
      ]),
    );
    const frozen = readdirSync(join(dir, 'src', 'generated')).filter((f) =>
      /^(pool|trainer|location|challenge)-.+-v\d+\.json$/.test(f),
    );
    expect(result.unchanged).toHaveLength(frozen.length);
  });

  it('refuses to change a frozen version and writes nothing', async () => {
    const before = readFileSync(generated('pool-gen3-classic-v1.json'), 'utf8');
    writeFileSync(poolPath(), readFileSync(poolPath(), 'utf8').replace('- Hydro Pump', '- Surf'));
    const result = await run();
    expect(result.ok).toBe(false);
    expect(result.errors).toContain(
      'pool "gen3-classic" v1 is already frozen in src/generated/pool-gen3-classic-v1.json and the source has changed. Frozen versions are immutable: bump the version to 2 (and add a schedule cut-over for challenges).',
    );
    expect(readFileSync(generated('pool-gen3-classic-v1.json'), 'utf8')).toBe(before);
    expect(existsSync(generated('pool-gen3-classic-v2.json'))).toBe(false);
  });

  it('freezes a bumped version alongside the old one and logs the change', async () => {
    const v1 = readFileSync(generated('pool-gen3-classic-v1.json'), 'utf8');
    writeFileSync(
      poolPath(),
      readFileSync(poolPath(), 'utf8')
        .replace('version: 1', 'version: 2')
        .replace('- Hydro Pump', '- Surf'),
    );
    const result = await run();
    expect(result.errors).toEqual([]);
    expect(result.written).toEqual([
      'src/generated/pool-gen3-classic-v2.json',
      'src/generated/index.ts',
      'src/generated/lazy-index.ts',
      'content-changelog.md',
    ]);
    expect(result.changelog).toEqual([
      '- 2026-10-13: pool `gen3-classic` v2 (36 sets; changed gyarados).',
    ]);
    expect(readFileSync(generated('pool-gen3-classic-v1.json'), 'utf8')).toBe(v1);
    expect(readFileSync(generated('index.ts'), 'utf8')).toMatch(
      /pool_gen3_classic_v1,\n {2}pool_gen3_classic_v2,/,
    );
    expect(readFileSync(join(dir, 'content-changelog.md'), 'utf8')).toMatch(
      /- 2026-10-13: pool `gen3-classic` v2 \(36 sets; changed gyarados\)\.\n$/,
    );
    // A second run is a no-op.
    expect((await run()).written).toEqual([]);
  });

  it('check mode reports stale generated files without writing', async () => {
    rmSync(generated('text-gen3.json'));
    const result = await run({ mode: 'check' });
    expect(result.ok).toBe(false);
    expect(result.errors.at(-1)).toMatch(/out of date \(src\/generated\/text-gen3\.json/);
    expect(existsSync(generated('text-gen3.json'))).toBe(false);
  });

  it('fails the coverage gate for an uncovered move; seeding records it as pending (still an error)', async () => {
    const path = join(dir, 'src', 'mechanics-coverage.json');
    const coverage = JSON.parse(readFileSync(path, 'utf8')) as {
      pendingSeverity: string;
      entries: Record<string, string>;
    };
    delete coverage.entries['move:toxic'];
    writeFileSync(
      path,
      `${JSON.stringify(coverage, null, 2)}
`,
    );

    const failed = await run({ mode: 'check' });
    expect(failed.errors.some((e) => e.startsWith('Coverage gate: move:toxic'))).toBe(true);

    const seeded = await run({ seedCoverage: true });
    expect(seeded.coverageSeeded).toEqual(['move:toxic']);
    expect(seeded.ok).toBe(false);
    expect(seeded.errors).toEqual([
      'Coverage gate: 1 id(s) still pending a mechanics fixture (move:toxic)',
    ]);
    expect(seeded.written).toEqual(['src/mechanics-coverage.json']);
    expect(JSON.parse(readFileSync(path, 'utf8')).entries['move:toxic']).toBe('pending');
  });

  it('adds a trainer challenge from content files alone (manifest, catalog and schedule follow)', async () => {
    // A new trainer, location and challenge: files only (species and sprites already mirrored).
    writeFileSync(
      join(dir, 'content', 'trainers', 'testtrainer.txt'),
      readFileSync(join(dir, 'content', 'trainers', 'red.txt'), 'utf8'),
    );
    const extra: Record<string, unknown> = {
      'content/trainers/testtrainer.ts': {
        id: 'testtrainer',
        version: 1,
        name: 'Test Trainer',
        sprite: 'red-gen3',
        ruleset: 'gen3',
        team: 'testtrainer.txt',
        lead: { policy: 'fixed', slot: 0 },
        ai: { profile: 'heuristic', params: { mistake: 0.2 } },
        lines: {
          intro: 'Strong Pokemon. Weak Pokemon. Show me your favourites.',
          outro: 'Well played.',
        },
      },
      'content/challenges/testtrainer.ts': {
        id: 'summit-testtrainer',
        version: 1,
        name: 'Test Trainer at the League',
        blurb: 'A test trainer of the week.',
        ruleset: 'gen3',
        trainer: 'testtrainer@1',
        location: 'indigo-plateau@1',
        pool: 'gen3-classic@1',
        teamStrategy: { kind: 'role-balanced', n: 6 },
        level: 100,
        teamSize: 6,
        modifiers: [],
        schedule: { kind: 'rotation', from: '2027-01-04', days: 7, slot: 0, of: 2 },
      },
    };
    for (const file of Object.keys(extra)) writeFileSync(join(dir, file), '// test fixture\n');
    const result = await run({
      importModule: (abs: string) => {
        const rel = abs.slice(dir.length + 1).replace(/\\/g, '/');
        return rel in extra ? Promise.resolve({ default: extra[rel] }) : importModule(abs);
      },
    });
    expect(result.errors).toEqual([]);
    expect(result.written).toEqual(
      expect.arrayContaining([
        'src/generated/trainer-testtrainer-v1.json',
        'src/generated/challenge-summit-testtrainer-v1.json',
        'src/generated/challenges.json',
        'src/generated/index.ts',
        'src/generated/lazy-index.ts',
      ]),
    );
    const manifest = JSON.parse(readFileSync(generated('challenges.json'), 'utf8')) as Array<{
      id: string;
      trainer: { name: string };
      schedule: { kind: string };
    }>;
    expect(manifest.find((c) => c.id === 'summit-testtrainer')).toMatchObject({
      trainer: { name: 'Test Trainer' },
      schedule: { kind: 'rotation' },
    });
    expect(readFileSync(generated('index.ts'), 'utf8')).toContain(
      'challenge_summit_testtrainer_v1',
    );
    const lazy = readFileSync(generated('lazy-index.ts'), 'utf8');
    expect(lazy).toContain('challenge_summit_testtrainer_v1');
    expect(lazy).toContain("'trainer-testtrainer-v1.json': () => fetchSnapshot(new URL(");
  });
});
