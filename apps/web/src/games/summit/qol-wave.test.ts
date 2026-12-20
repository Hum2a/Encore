import type { CompiledSet } from '@encore/game-summit';
import { describe, expect, it } from 'vitest';
import {
  compareDexRows,
  dexGeneration,
  forecastEstimateLabel,
  hpReadout,
  lastFoeMoveName,
  lockCopy,
  logLineVisible,
  monthlyWrapFromKeys,
  outcomeStingDelayMs,
  quadWeaknessWarning,
  resistSummary,
  sandboxTeamTotals,
  isShinyWeek,
  seasonalHubClass,
  seasonalHubClasses,
  sharedQuadWeaknesses,
  sortSwitchParty,
  speedCalloutCopy,
  switchAnnouncement,
  trickRoomFromLog,
  turnPlainText,
} from './qol-wave.js';

const mon = (types: string[], id = types.join('-')) =>
  ({
    id,
    species: id,
    types,
    ability: { id: 'noability', name: 'None' },
    moves: [],
    stats: { hp: 100, atk: 100, def: 100, spa: 100, spd: 100, spe: 100 },
  }) as unknown as CompiledSet;

describe('speedCalloutCopy', () => {
  it('names a tie and a Trick Room flip', () => {
    expect(speedCalloutCopy(100, 100, 'Snorlax', false).text).toBe('Speed is a tie.');
    expect(speedCalloutCopy(80, 120, 'Snorlax', false).tone).toBe('slow');
    expect(speedCalloutCopy(80, 120, 'Snorlax', true).text).toContain('Trick Room flips this.');
    expect(speedCalloutCopy(80, 120, 'Snorlax', true).tone).toBe('fast');
    expect(speedCalloutCopy(100, 100, 'Snorlax', true).text).toContain('tie');
  });
});

describe('trickRoomFromLog', () => {
  it('tracks set and wore off', () => {
    expect(trickRoomFromLog(['Twisted dimensions!', 'Trick Room is up.'])).toBe(true);
    expect(trickRoomFromLog(['Trick Room wore off!'])).toBe(false);
  });
});

describe('forecast and log helpers', () => {
  it('labels a range as an estimate', () => {
    expect(forecastEstimateLabel(12, 40)).toBe('est. 12-40%');
  });

  it('filters KOs, switches and crits and copies one turn', () => {
    expect(logLineVisible('A critical hit!', 'crit')).toBe(true);
    expect(logLineVisible('Pikachu fainted!', 'ko')).toBe(true);
    expect(logLineVisible('Go! Jolteon!', 'switch')).toBe(true);
    expect(logLineVisible('Pikachu used Thunderbolt!', 'ko')).toBe(false);
    expect(turnPlainText(2, ['Go! Jolteon!'])).toBe('Turn 2\nGo! Jolteon!');
  });
});

describe('switch sort and resist', () => {
  it('sorts by speed, HP, or party order', () => {
    const party = [
      { slot: 0, hp: 10, maxhp: 100, speed: 40 },
      { slot: 1, hp: 80, maxhp: 100, speed: 120 },
      { slot: 2, hp: 50, maxhp: 100, speed: 90 },
    ];
    expect(sortSwitchParty(party, 'party').map((m) => m.slot)).toEqual([0, 1, 2]);
    expect(sortSwitchParty(party, 'speed').map((m) => m.slot)).toEqual([1, 2, 0]);
    expect(sortSwitchParty(party, 'hp').map((m) => m.slot)).toEqual([1, 2, 0]);
  });

  it('names bench resists', () => {
    const summary = resistSummary(
      [
        {
          name: 'Gyarados',
          fainted: false,
          types: ['Water', 'Flying'],
          set: mon(['Water', 'Flying']),
        },
        { name: 'Jolteon', fainted: true, types: ['Electric'], set: mon(['Electric']) },
      ],
      3,
      'Ground',
    );
    expect(summary).toMatch(/Resists Ground: Gyarados/);
  });
});

describe('draft weakness and dex sort', () => {
  it('warns when two picks share a 4x weakness', () => {
    const team = [mon(['Fire', 'Flying'], 'a'), mon(['Bug', 'Flying'], 'b')];
    const types = sharedQuadWeaknesses(team, 3);
    expect(types).toContain('Rock');
    expect(quadWeaknessWarning(types)).toMatch(/Shared 4x weakness/);
  });

  it('sorts never used, type, and generation', () => {
    const rows = [
      { species: 'Zapdos', types: ['Electric'], rulesets: ['gen1'], used: 2 },
      { species: 'Abra', types: ['Psychic'], rulesets: ['gen3'], used: 0 },
    ];
    expect(dexGeneration(['gen9', 'gen3'])).toBe(3);
    const never = [...rows].sort((a, b) => compareDexRows('never', a, b));
    expect(never[0]!.species).toBe('Abra');
    const byType = [...rows].sort((a, b) => compareDexRows('type', a, b));
    expect(byType[0]!.species).toBe('Zapdos');
  });
});

describe('wrap, sting, lock, totals', () => {
  it('counts a month without new scoring', () => {
    expect(
      monthlyWrapFromKeys(
        [
          { key: 'summit:2026-10-02', outcome: 'won' },
          { key: 'summit:2026-10-03', outcome: 'lost' },
          { key: 'summit:2026-09-01', outcome: 'won' },
        ],
        '2026-10',
      ),
    ).toEqual({ battles: 2, wins: 1, losses: 1 });
  });

  it('delays the sting past a short voice line', () => {
    expect(outcomeStingDelayMs('You beat Red!')).toBeGreaterThan(500);
  });

  it('includes a stored device hint in the two-tab copy', () => {
    expect(lockCopy('taken', 'Windows')).toContain('Windows');
    expect(lockCopy('taken', null)).not.toContain('(');
  });

  it('totals types and speed', () => {
    expect(
      sandboxTeamTotals([
        { types: ['Water', 'Ice'], stats: { spe: 60 } },
        { types: ['Water'], stats: { spe: 100 } },
      ]),
    ).toEqual({ types: ['Ice', 'Water'], speed: 160 });
  });

  it('announces the new active Pokémon and keeps percent off by default', () => {
    expect(switchAnnouncement('Jolteon')).toBe('Jolteon is now your active Pokémon.');
    expect(hpReadout(50, 100, true, false, 50)).toBe('50/100');
    expect(hpReadout(50, 100, true, true, 50)).toBe('50/100 (50%)');
  });

  it('reads the foe last move and a seasonal class', () => {
    expect(
      lastFoeMoveName(['You used Tackle!', "Red's Snorlax used Body Slam!"], ['Snorlax']),
    ).toBe('Body Slam');
    expect(seasonalHubClass(10)).toBe('summit-hub--season-autumn');
  });

  it('marks shiny week as the first seven UTC days of Mar/Jun/Sep/Dec', () => {
    for (const month of [3, 6, 9, 12]) {
      expect(isShinyWeek(month, 1)).toBe(true);
      expect(isShinyWeek(month, 7)).toBe(true);
      expect(isShinyWeek(month, 8)).toBe(false);
    }
    for (const month of [1, 2, 4, 5, 7, 8, 10, 11]) {
      expect(isShinyWeek(month, 1)).toBe(false);
    }
    expect(seasonalHubClasses(12, 3)).toBe('summit-hub--season-winter summit-hub--shiny-week');
    expect(seasonalHubClasses(12, 14)).toBe('summit-hub--season-winter');
    expect(seasonalHubClasses(4, 3)).toBe('summit-hub--season-spring');
  });
});
