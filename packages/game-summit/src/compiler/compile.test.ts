import { describe, expect, it } from 'vitest';
import { createSimContentDex } from '../node/sim-dex.js';
import { getRuleset } from '../registry/ruleset.js';
import { compileContent, type ContentSources } from './compile.js';
import { checkCoverage, seedCoverage, type CoverageFile } from './coverage.js';
import { planFreeze } from './freeze.js';
import type { SpriteManifest } from '../sprites.js';

const gen3 = getRuleset('gen3');
const dex = createSimContentDex(gen3);

const LEGAL_SET = `Pikachu @ Light Ball
Ability: Static
EVs: 4 HP / 252 SpA / 252 Spe
Timid Nature
- Thunderbolt
- Iron Tail
- Quick Attack
- Thunder Wave`;

const text = (species: Record<string, string>, extra: Partial<Record<string, object>> = {}) => [
  {
    file: 'content/text/gen3/species.ts',
    ruleset: 'gen3',
    kind: 'species' as const,
    value: species,
  },
  {
    file: 'content/text/gen3/abilities.ts',
    ruleset: 'gen3',
    kind: 'abilities' as const,
    value: extra.abilities ?? { static: 'Static text.' },
  },
  {
    file: 'content/text/gen3/items.ts',
    ruleset: 'gen3',
    kind: 'items' as const,
    value: extra.items ?? { lightball: 'Light Ball text.' },
  },
  {
    file: 'content/text/gen3/moves.ts',
    ruleset: 'gen3',
    kind: 'moves' as const,
    value: extra.moves ?? {
      thunderbolt: 'a',
      irontail: 'b',
      quickattack: 'c',
      thunderwave: 'd',
    },
  },
];

const COVERED: CoverageFile = {
  pendingSeverity: 'warning',
  entries: {
    'ability:static': 'covered',
    'item:lightball': 'covered',
    'move:thunderbolt': 'covered',
    'move:irontail': 'covered',
    'move:quickattack': 'covered',
    'move:thunderwave': 'covered',
  },
};

function sources(pool: string, overrides: Partial<ContentSources> = {}): ContentSources {
  return {
    pools: [{ file: 'content/pools/test.txt', text: pool }],
    trainers: [],
    locations: [],
    challenges: [],
    text: text({ pikachu: 'Pikachu text.' }),
    ...overrides,
  };
}

const compile = (src: ContentSources, coverage: CoverageFile = COVERED) =>
  compileContent({ sources: src, frozen: [], coverage, dexFor: () => dex });

describe('compileContent', () => {
  it('compiles a legal pool with stats, BST and Gen 3 categories', () => {
    const out = compile(sources(`# id: test | ruleset: gen3 | version: 1\n\n${LEGAL_SET}\n`));
    expect(out.errors).toEqual([]);
    expect(out.warnings).toEqual([]);
    const pool = out.artifacts[0];
    expect(pool).toMatchObject({ kind: 'pool', id: 'test', version: 1, ruleset: 'gen3' });
    if (pool?.kind !== 'pool') throw new Error('expected a pool');
    expect(pool.sets[0]).toMatchObject({
      id: 'pikachu',
      types: ['Electric'],
      bst: 300,
      stats: { hp: 212, spe: 306 },
    });
    expect(pool.sets[0]!.moves.map((m) => [m.id, m.category, m.pp])).toEqual([
      ['thunderbolt', 'Special', 24],
      ['irontail', 'Physical', 24],
      ['quickattack', 'Physical', 48],
      ['thunderwave', 'Status', 32],
    ]);
    expect(out.texts[0]?.species).toEqual({ pikachu: 'Pikachu text.' });
  });

  it('reports validator errors readably, with file, line and set', () => {
    const illegal = `# id: test | ruleset: gen3 | version: 1

${LEGAL_SET}

Gyarados @ Choice Scarf
Ability: Moxie
EVs: 4 HP / 252 Atk / 252 Spe
Adamant Nature
- Dragon Dance
- Earthquake
- Double-Edge
- Moonblast
`;
    const out = compile(sources(illegal));
    const gyarados = out.errors.filter((e) => e.startsWith('content/pools/test.txt:12 Gyarados: '));
    expect(gyarados).toEqual(
      expect.arrayContaining([
        "content/pools/test.txt:12 Gyarados: Gyarados's item Choice Scarf does not exist in Gen 3.",
        "content/pools/test.txt:12 Gyarados: Gyarados's move Moonblast does not exist in Gen 3.",
        'content/pools/test.txt:12 Gyarados: unknown item "Choice Scarf" in gen3',
      ]),
    );
    for (const error of out.errors) {
      expect(error).not.toMatch(/\n|at .+\(.+:\d+:\d+\)/);
    }
  });

  it('flags unlearnable moves and missing lines', () => {
    const out = compile(
      sources(
        `# id: test | ruleset: gen3 | version: 1\n\nPikachu @ Light Ball\nEVs: 4 HP\n- Hydro Pump\n`,
      ),
    );
    expect(out.errors).toEqual(
      expect.arrayContaining([
        'content/pools/test.txt:3 Pikachu: missing "Ability:" line',
        'content/pools/test.txt:3 Pikachu: missing "<Nature> Nature" line',
        expect.stringMatching(/^content\/pools\/test\.txt:3 Pikachu: .*Hydro Pump/),
      ]),
    );
  });

  it('requires description text for every species, ability, item and move', () => {
    const out = compile({
      ...sources(`# id: test | ruleset: gen3 | version: 1\n\n${LEGAL_SET}\n`),
      text: text({}, { moves: { thunderbolt: 'a', irontail: 'b', quickattack: 'c' } }),
    });
    expect(out.errors).toEqual([
      'content/text/gen3/species.ts: missing gen3 description for "pikachu" (used by pool test@1 pikachu)',
      'content/text/gen3/moves.ts: missing gen3 description for "thunderwave" (used by pool test@1 pikachu)',
    ]);
  });

  it('checks header ids, duplicate set ids and pinned challenge references', () => {
    const doubled = `# id: other | ruleset: gen3 | version: 1\n\n${LEGAL_SET}\n\n${LEGAL_SET}\n`;
    expect(compile(sources(doubled)).errors).toContain(
      'content/pools/test.txt: header id "other" must match the file name',
    );
    const dup = compile(
      sources(`# id: test | ruleset: gen3 | version: 1\n\n${LEGAL_SET}\n\n${LEGAL_SET}\n`),
    );
    expect(dup.errors).toContain(
      'content/pools/test.txt:12 Pikachu: duplicate set id "pikachu"; add "# id: <unique-id>" above the set',
    );
    const challenge = compile(
      sources(`# id: test | ruleset: gen3 | version: 1\n\n${LEGAL_SET}\n`, {
        challenges: [
          {
            file: 'content/challenges/x.ts',
            value: {
              id: 'summit-test',
              version: 1,
              name: 'Test',
              ruleset: 'gen3',
              trainer: 'nobody@1',
              location: 'nowhere@1',
              pool: 'test@1',
              teamStrategy: { kind: 'draft', offer: 12, pick: 6 },
              level: 100,
              teamSize: 6,
              modifiers: [],
              schedule: { kind: 'daily', from: '2026-11-01' },
            },
          },
        ],
      }),
    );
    expect(challenge.errors).toEqual(
      expect.arrayContaining([
        'content/challenges/x.ts: trainer "nobody@1" does not exist',
        'content/challenges/x.ts: location "nowhere@1" does not exist',
        'content/challenges/x.ts: pool "test" has fewer species than the draft offer',
      ]),
    );
  });
});

describe('coverage gate', () => {
  const pool = `# id: test | ruleset: gen3 | version: 1\n\n${LEGAL_SET}\n`;

  it('fails when an ability, item or move has no coverage entry', () => {
    const { 'move:thunderwave': _drop, ...entries } = COVERED.entries;
    void _drop;
    const out = compile(sources(pool), { pendingSeverity: 'warning', entries });
    expect(out.missingCoverage).toEqual(['move:thunderwave']);
    expect(out.errors).toEqual([
      expect.stringMatching(/^Coverage gate: move:thunderwave \(used by pool test@1 pikachu\)/),
    ]);
  });

  it('warns on pending entries until pendingSeverity is "error"', () => {
    const pending: CoverageFile = {
      pendingSeverity: 'warning',
      entries: { ...COVERED.entries, 'move:thunderwave': 'pending' },
    };
    const warned = compile(sources(pool), pending);
    expect(warned.errors).toEqual([]);
    expect(warned.warnings).toEqual([
      'Coverage gate: 1 id(s) still pending a mechanics fixture (move:thunderwave)',
    ]);
    const strict = compile(sources(pool), { ...pending, pendingSeverity: 'error' });
    expect(strict.errors).toEqual(warned.warnings);
    expect(strict.warnings).toEqual([]);
  });

  it('seeds missing keys as pending without touching covered ones', () => {
    const seeded = seedCoverage(
      { pendingSeverity: 'warning', entries: { 'move:surf': 'covered' } },
      ['move:surf', 'ability:static'],
    );
    expect(seeded.entries).toEqual({ 'ability:static': 'pending', 'move:surf': 'covered' });
    expect(Object.keys(seeded.entries)).toEqual(['ability:static', 'move:surf']);
    expect(checkCoverage(new Map([['move:surf', ['x']]]), seeded)).toEqual({
      errors: [],
      warnings: [],
      missing: [],
    });
  });
});

describe('planFreeze', () => {
  const out = compile(sources(`# id: test | ruleset: gen3 | version: 1\n\n${LEGAL_SET}\n`));
  const artifact = out.artifacts[0]!;

  it('writes new versions and treats identical (reformatted) content as a no-op', () => {
    expect(planFreeze([artifact], new Map()).writes.map((w) => w.file)).toEqual([
      'pool-test-v1.json',
    ]);
    const reformatted = JSON.stringify(artifact);
    expect(planFreeze([artifact], new Map([['pool-test-v1.json', reformatted]]))).toMatchObject({
      writes: [],
      unchanged: ['pool-test-v1.json'],
      conflicts: [],
    });
  });

  it('refuses to change a frozen version', () => {
    const frozen = JSON.stringify({ ...artifact, name: 'Different' });
    const plan = planFreeze([artifact], new Map([['pool-test-v1.json', frozen]]));
    expect(plan.writes).toEqual([]);
    expect(plan.conflicts).toEqual([
      'pool "test" v1 is already frozen in src/generated/pool-test-v1.json and the source has changed. Frozen versions are immutable: bump the version to 2 (and add a schedule cut-over for challenges).',
    ]);
  });
});

describe('sprite gate', () => {
  const src = sources(`# id: test | ruleset: gen3 | version: 1

${LEGAL_SET}
`);
  const run = (sprites: SpriteManifest | null) =>
    compileContent({ sources: src, frozen: [], coverage: COVERED, dexFor: () => dex, sprites });
  const entry = { path: '/summit/sprites/gen3/pikachu.png', w: 96, h: 96, sha256: 'a'.repeat(64) };

  it('passes when every species has its default-style sprite', () => {
    expect(run({ pikachu: { gen3: entry } }).errors).toEqual([]);
  });

  it('fails when a species has no default-style sprite or the manifest is missing', () => {
    expect(run({ pikachu: { 'gen3-back': entry } }).errors).toEqual([
      'Sprites: species "pikachu" gen3 sprite (pool test@1 pikachu) is not mirrored. Run "npm run summit:assets", then retry.',
    ]);
    expect(run(null).errors).toEqual([
      'src/generated/sprites-manifest.json is missing. Run "npm run summit:assets" first.',
    ]);
  });
});
