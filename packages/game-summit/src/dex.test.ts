import type { TurnRecord } from '@encore/battle-engine';
import { describe, expect, it } from 'vitest';
import { craftBattle, craftRecord } from './__fixtures__/records.js';
import { battleCredits, dexCatalog, summitDex } from './dex.js';
import { puzzleContext } from './generate.js';
import { summitContent } from './registry/content.js';
import { summitGameModule } from './summit-module.js';
import type { SummitPlayState } from './types.js';

const { puzzle } = summitGameModule.generate({ seed: 'dex-test', difficulty: 'medium' });
const team = puzzleContext(summitContent, puzzle).team;

function finish(records: TurnRecord[], lead = 0): SummitPlayState {
  let state = summitGameModule.applyMove(summitGameModule.init(puzzle), {
    type: 'lead',
    idx: lead,
  }).state;
  state = summitGameModule.applyMove(state, { type: 'start' }).state;
  for (const record of records)
    state = summitGameModule.applyMove(state, { type: 'turn', record }).state;
  return state;
}

/** A record with the player's active slot set and some foes fainted. */
const at = (turn: number, pa: number, rFainted: number[], extra: Partial<TurnRecord> = {}) => {
  const record = craftRecord({
    turn,
    rFainted,
    ...(turn === 6 ? { outcome: 'won' as const } : {}),
  });
  return { ...record, ...extra, snapshot: { ...record.snapshot, pa } } as TurnRecord;
};

describe('battleCredits', () => {
  it('credits knockouts to the Pokémon on the field, and the switch-in on a switch turn', () => {
    const state = finish(
      [
        at(1, 0, [0]),
        at(2, 0, [0, 1]),
        at(3, 2, [0, 1, 2], { action: { type: 'switch', idx: 2 } }),
        at(4, 2, [0, 1, 2, 3]),
        at(5, 2, [0, 1, 2, 3, 4]),
        at(6, 2, [0, 1, 2, 3, 4, 5]),
      ],
      0,
    );
    const credits = battleCredits(state);
    expect(credits.kos).toEqual([2, 0, 4, 0, 0, 0]);
    expect(credits.mvp).toBe(2);
    expect(credits.damage[2]).toBeCloseTo(4);
  });

  it('has no MVP without a knockout', () => {
    const lost = finish(craftBattle({ turn: 3, outcome: 'lost', pFainted: [0, 1, 2, 3, 4, 5] }));
    expect(battleCredits(lost).mvp).toBeNull();
  });
});

describe('summitDex', () => {
  it('counts use, wins, MVPs, KOs and leads per species, skipping unfinished attempts', () => {
    const win = finish(craftBattle({ turn: 6, outcome: 'won', rFainted: [0, 1, 2, 3, 4, 5] }), 1);
    const loss = finish(craftBattle({ turn: 4, outcome: 'lost', pFainted: [0, 1, 2, 3, 4, 5] }), 0);
    const playing = finish([craftRecord({ turn: 1 })]);
    const dex = summitDex([
      { gameId: 'summit', state: win },
      { gameId: 'summit', state: loss },
      { gameId: 'summit-lance', state: playing },
    ]);
    expect(dex.battles).toBe(2);
    expect(dex.wins).toBe(1);
    expect(dex.byChallenge).toEqual([{ gameId: 'summit', battles: 2, wins: 1 }]);
    // Crafted records keep slot 0 on the field, so it takes the KOs after the lead (slot 1) goes.
    const lead = dex.species.find((s) => s.speciesId === team[1]!.speciesId)!;
    expect(lead).toMatchObject({ used: 2, won: 1, led: 1, ledWon: 1, mvp: 0, kos: 0 });
    const first = dex.species.find((s) => s.speciesId === team[0]!.speciesId)!;
    expect(first).toMatchObject({ used: 2, won: 1, led: 1, ledWon: 0, mvp: 1, kos: 6 });
  });

  it('lists every species a player can field, across rulesets', () => {
    const catalog = dexCatalog();
    expect(catalog.length).toBeGreaterThan(60);
    const tauros = catalog.find((s) => s.speciesId === 'tauros')!;
    expect(tauros.rulesets).toContain('gen1');
    expect(new Set(catalog.map((s) => s.speciesId)).size).toBe(catalog.length);
  });
});
