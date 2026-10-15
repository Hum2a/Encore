import { describe, expect, it } from 'vitest';
import { buildSummitDex } from './admin-dex.js';
import { appendSetToPoolDraft, reportPoolDraftGaps } from './pool-draft.js';

describe('buildSummitDex', () => {
  it('lists every frozen pool set with challenge pins', () => {
    const dex = buildSummitDex();
    expect(dex.pools.length).toBeGreaterThan(0);
    expect(dex.sets.length).toBeGreaterThan(0);
    const classic = dex.pools.find((p) => p.id === 'gen3-classic' && p.version === 1);
    expect(classic?.setCount).toBe(36);
    const gyara = dex.sets.find((s) => s.setId === 'gyarados' && s.poolId === 'gen3-classic');
    expect(gyara?.species).toBe('Gyarados');
    expect(gyara?.moves.length).toBeGreaterThan(0);
  });
});

describe('appendSetToPoolDraft', () => {
  it('appends a single set with metadata', () => {
    const base = `# id: gen3-expanded | ruleset: gen3 | version: 2

Gyarados @ Leftovers
Ability: Intimidate
EVs: 4 HP / 252 Atk / 252 Spe
Adamant Nature
- Dragon Dance
- Earthquake
- Double-Edge
- Hydro Pump
`;
    const next = appendSetToPoolDraft(
      base,
      `Jolteon @ Magnet
Ability: Volt Absorb
EVs: 4 HP / 252 SpA / 252 Spe
Timid Nature
- Thunderbolt
- Thunder Wave
- Shadow Ball
- Substitute
`,
      { tags: ['special'], weight: 2 },
    );
    expect(next).toContain('# tags: special | weight: 2');
    expect(next).toContain('Jolteon @ Magnet');
  });
});

describe('reportPoolDraftGaps', () => {
  it('flags a draft version that is not above frozen', () => {
    const source = `# id: gen3-classic | ruleset: gen3 | version: 1

Gyarados @ Leftovers
Ability: Intimidate
EVs: 4 HP / 252 Atk / 252 Spe
Adamant Nature
- Dragon Dance
- Earthquake
- Double-Edge
- Hydro Pump

Jolteon @ Magnet
Ability: Volt Absorb
EVs: 4 HP / 252 SpA / 252 Spe
Timid Nature
- Thunderbolt
- Thunder Wave
- Shadow Ball
- Substitute

Alakazam @ Twisted Spoon
Ability: Synchronize
EVs: 4 HP / 252 SpA / 252 Spe
Timid Nature
- Psychic
- Fire Punch
- Thunder Punch
- Recover

Machamp @ Leftovers
Ability: Guts
EVs: 252 HP / 252 Atk / 4 SpD
Adamant Nature
- Cross Chop
- Rock Slide
- Earthquake
- Bulk Up

Gengar @ Leftovers
Ability: Levitate
EVs: 4 HP / 252 SpA / 252 Spe
Timid Nature
- Thunderbolt
- Ice Punch
- Psychic
- Hypnosis

Starmie @ Leftovers
Ability: Natural Cure
EVs: 4 HP / 252 SpA / 252 Spe
Timid Nature
- Surf
- Thunderbolt
- Ice Beam
- Recover
`;
    const gaps = reportPoolDraftGaps(source);
    expect(gaps.errors.some((e) => /frozen through version/i.test(e))).toBe(true);
  });
});
