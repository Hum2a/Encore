import { describe, expect, it } from 'vitest';
import { battleSetup } from './battle-setup.js';
import { toBattleSet } from './registry/content.js';
import { RULESET_IDS } from './registry/refs.js';
import { compiledSetSchema } from './registry/schemas.js';
import { sandboxCatalog, sandboxContent, sandboxProblem, sandboxPuzzle } from './sandbox.js';
import { exportSandboxPaste, importSandboxPaste, loadRulesetLegality } from './sandbox-paste.js';

const paldea = [
  'My coin (Gholdengo) @ Leftovers',
  'Ability: Good as Gold',
  'Level: 50',
  'Shiny: Yes',
  'Tera Type: Steel',
  'EVs: 252 SpA / 4 SpD / 252 Spe',
  'Timid Nature',
  'IVs: 0 Atk',
  '- Make It Rain',
  '- Shadow Ball',
].join('\n');

describe('sandbox team pastes', () => {
  it('imports a Gen 9 set into a valid sandbox setup and preserves order and playable fields', async () => {
    const { pools, trainers } = sandboxCatalog();
    const pool = pools.find((candidate) => candidate.ruleset === 'gen9')!;
    const trainer = trainers.find((candidate) => candidate.ruleset === 'gen9')!;
    const data = await loadRulesetLegality('gen9');
    const text = paldea + '\r\n\r\n' + exportSandboxPaste([pool.sets[0]!], pool.ruleset);
    const result = importSandboxPaste(text, data, pool);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(result.problems.join('\n'));
    expect(result.sets[0]).toMatchObject({
      name: 'My coin',
      species: 'Gholdengo',
      level: 50,
      shiny: true,
      nature: 'Timid',
      evs: { spa: 252, spd: 4, spe: 252 },
      ivs: { atk: 0 },
      ability: { id: 'goodasgold' },
    });
    expect(result.sets[1]?.species).toBe(pool.sets[0]?.species);
    for (const set of result.sets) expect(compiledSetSchema.safeParse(set).success).toBe(true);
    const exported = exportSandboxPaste(result.sets, pool.ruleset);
    expect(exported).not.toContain('#');
    expect(importSandboxPaste(exported, data, pool)).toEqual(result);

    const config = {
      pool: pool.id + '@' + String(pool.version),
      trainer: trainer.id + '@' + String(trainer.version),
      setIds: result.sets.map((set) => set.id),
      custom: result.sets,
      modifiers: [],
      lead: 0,
      seed: 'test-paste',
    };
    expect(sandboxProblem(config)).toBeNull();
    const puzzle = sandboxPuzzle(config);
    expect(puzzle.rulesetId).toBe('gen9');
    expect(battleSetup(puzzle, 0, sandboxContent(config)).p1.team).toEqual(
      result.sets.map(toBattleSet),
    );
  });

  it.each(RULESET_IDS)('round-trips every frozen %s pool in pick order', async (ruleset) => {
    const data = await loadRulesetLegality(ruleset);
    const { pools } = sandboxCatalog();
    const matching = pools.filter((pool) => pool.ruleset === ruleset);
    expect(matching.length).toBeGreaterThan(0);
    for (const pool of matching) {
      for (let index = 0; index < pool.sets.length; index += 6) {
        const before = pool.sets.slice(index, index + 6).reverse();
        const result = importSandboxPaste(exportSandboxPaste(before, ruleset), data, pool);
        if (!result.ok) throw new Error(pool.id + ': ' + result.problems.join('\n'));
        expect(result.sets.map(toBattleSet)).toEqual(before.map(toBattleSet));
      }
    }
  });

  it('does not let edits bypass the validator on a previously compiled transfer set', async () => {
    const data = await loadRulesetLegality('gen4');
    const pool = sandboxCatalog().pools.find((candidate) => candidate.id === 'gen4-sinnoh')!;
    const blissey = pool.sets.find(
      (set) => set.speciesId === 'blissey' && set.moves.some((move) => move.id === 'seismictoss'),
    )!;
    const paste = exportSandboxPaste([blissey], 'gen4');
    expect(importSandboxPaste(paste, data, pool).ok).toBe(true);
    expect(
      importSandboxPaste(paste.replace('Seismic Toss', 'Spacial Rend'), data, pool),
    ).toMatchObject({
      ok: false,
      problems: [expect.stringMatching(/Spacial Rend in Gen 4/)],
    });
  });

  it('uses Gen 2 stat experience and typed Hidden Power DVs without adding later fields', async () => {
    const data = await loadRulesetLegality('gen2');
    const result = importSandboxPaste(
      'Snorlax @ Leftovers\n- Body Slam\n- Hidden Power [Ice]',
      data,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(result.problems.join('\n'));
    expect(result.sets[0]).toMatchObject({
      evs: { hp: 252, atk: 252, spe: 252 },
      ivs: { atk: 30, def: 26 },
    });
    const text = exportSandboxPaste(result.sets, 'gen2');
    expect(text).toContain('IVs: 26 Def');
    expect(text).not.toMatch(/Ability|Nature|EVs/);
    expect(importSandboxPaste(text, data)).toEqual(result);
    expect(importSandboxPaste('Snorlax\nAbility: Thick Fat\n- Body Slam', data)).toMatchObject({
      ok: false,
      problems: [expect.stringMatching(/Abilities do not exist in Gen 2/)],
    });
  });

  it('reports species, moves, abilities and held items against the selected ruleset', async () => {
    const gen4 = await loadRulesetLegality('gen4');
    expect(importSandboxPaste(paldea, gen4)).toMatchObject({
      ok: false,
      problems: expect.arrayContaining([
        expect.stringMatching(/Gholdengo is not in the Gen 4 dex/),
      ]),
    });
    const gen9 = await loadRulesetLegality('gen9');
    const bad = paldea
      .replace('Leftovers', 'A made-up item')
      .replace('Good as Gold', 'Protean')
      .replace('Shadow Ball', 'Spacial Rend');
    const result = importSandboxPaste(bad, gen9);
    expect(result).toMatchObject({
      ok: false,
      problems: expect.arrayContaining([
        expect.stringMatching(/item.*Gen 9/),
        expect.stringMatching(/cannot learn Spacial Rend in Gen 9/),
      ]),
    });
    expect(importSandboxPaste(paldea.replace('Good as Gold', 'Protean'), gen9)).toMatchObject({
      ok: false,
      problems: expect.arrayContaining([expect.stringMatching(/cannot have that ability/)]),
    });
  });

  it('fails atomically with a line number, size/slot limit, or unsupported individual options', async () => {
    const data = await loadRulesetLegality('gen9');
    expect(importSandboxPaste(paldea + '\n\nPikachu\nEVs: 2 Luck\n- Tackle', data)).toMatchObject({
      ok: false,
      problems: [expect.stringMatching(/Line \d+: Bad stat entry/)],
    });
    expect(importSandboxPaste(Array(7).fill(paldea).join('\n\n'), data)).toMatchObject({
      ok: false,
    });
    expect(importSandboxPaste(' '.repeat(16_385), data)).toMatchObject({ ok: false });
    expect(importSandboxPaste(paldea.replace('Level: 50', 'Level: 101'), data)).toMatchObject({
      ok: false,
      problems: expect.arrayContaining([expect.stringMatching(/Level must be 1-100/)]),
    });
    expect(
      importSandboxPaste(paldea.replace('Tera Type: Steel', 'Tera Type: Fairy'), data),
    ).toMatchObject({
      ok: false,
      problems: expect.arrayContaining([
        expect.stringMatching(/does not support changing Tera type/),
      ]),
    });
  });
});
