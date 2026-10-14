import { dailySeed, makeRng } from '@encore/engine-core';
import { describe, expect, it } from 'vitest';
import { summitContent } from './content.js';
import type { CompiledSet } from './schemas.js';
import {
  draft,
  fixed,
  getTeamStrategy,
  listTeamStrategies,
  matchesTheme,
  pickTeam,
  randomN,
  roleBalanced,
  roleOf,
  themed,
} from './team-strategy.js';

const pool = summitContent.get('pool', 'gen3-classic@1').sets;
const ids = (team: CompiledSet[]) => team.map((s) => s.id);

describe('team strategy registry', () => {
  it('implements every strategy kind', () => {
    expect(listTeamStrategies().map((s) => [s.kind, s.implemented])).toEqual([
      ['random-n', true],
      ['role-balanced', true],
      ['draft', true],
      ['themed', true],
      ['fixed', true],
    ]);
    expect(getTeamStrategy('draft').kind).toBe('draft');
  });
});

describe('role-balanced', () => {
  const pick = (seed: string, roles?: string[]) =>
    roleBalanced(makeRng(seed), pool, { kind: 'role-balanced', n: 6, ...(roles ? { roles } : {}) });

  it('fills the default roles with distinct species, deterministically', () => {
    const team = pick('rb-1');
    expect(new Set(team.map((s) => s.speciesId)).size).toBe(6);
    expect(team.map(roleOf).slice(0, 4)).toEqual(['physical', 'special', 'physical', 'special']);
    expect(roleOf(team[4]!)).toBe('support');
    expect(ids(pick('rb-1'))).toEqual(ids(team));
    expect(ids(pick('rb-2'))).not.toEqual(ids(team));
  });

  it('honours requested roles and covers several attacking types', () => {
    const team = pick('rb-3', ['special']);
    expect(team.every((s) => roleOf(s) === 'special')).toBe(true);
    const types = new Set(
      team.flatMap((s) => s.moves.filter((m) => m.category !== 'Status').map((m) => m.type)),
    );
    expect(types.size).toBeGreaterThanOrEqual(5);
  });
});

describe('themed', () => {
  it('only picks sets of the theme type', () => {
    const team = themed(makeRng('water'), pool, {
      kind: 'themed',
      n: 4,
      theme: { kind: 'type', type: 'Water' },
    });
    expect(team).toHaveLength(4);
    expect(team.every((s) => s.types.includes('Water'))).toBe(true);
  });

  it('matches generation and tag themes through set tags', () => {
    const tagged = { ...pool[0]!, tags: ['gen1', 'pivot'] };
    expect(matchesTheme(tagged, { kind: 'generation', gen: 1 })).toBe(true);
    expect(matchesTheme(tagged, { kind: 'generation', gen: 3 })).toBe(false);
    expect(matchesTheme(tagged, { kind: 'tag', tag: 'pivot' })).toBe(true);
  });

  it('refuses a theme the pool cannot fill', () => {
    expect(() =>
      themed(makeRng('x'), pool, { kind: 'themed', n: 6, theme: { kind: 'type', type: 'Ice' } }),
    ).toThrow(/fewer than 6 species/);
  });
});

describe('fixed and draft', () => {
  it('fixed returns the listed sets in order', () => {
    const team = fixed(makeRng('x'), pool, { kind: 'fixed', setIds: ['gengar', 'lapras'] });
    expect(ids(team)).toEqual(['gengar', 'lapras']);
    expect(() => fixed(makeRng('x'), pool, { kind: 'fixed', setIds: ['missingno'] })).toThrow();
  });

  it('draft offers `offer` distinct species', () => {
    const offer = draft(makeRng('d'), pool, { kind: 'draft', offer: 12, pick: 6 });
    expect(new Set(offer.map((s) => s.speciesId)).size).toBe(12);
    expect(() => draft(makeRng('d'), pool, { kind: 'draft', offer: 4, pick: 6 })).toThrow();
  });
});

describe('random-n', () => {
  it('is deterministic for a makeRng seed', () => {
    const seed = dailySeed('summit', '2026-11-01', 'medium');
    const a = randomN(makeRng(seed).fork('team'), pool, { kind: 'random-n', n: 6 });
    const b = randomN(makeRng(seed).fork('team'), pool, { kind: 'random-n', n: 6 });
    expect(ids(a)).toEqual(ids(b));
    expect(a).toHaveLength(6);
  });

  it('pins the launch-day team (golden)', () => {
    const team = pickTeam(makeRng(dailySeed('summit', '2026-11-01', 'medium')).fork('team'), pool, {
      kind: 'random-n',
      n: 6,
    });
    expect(ids(team)).toMatchInlineSnapshot(`
      [
        "sceptile",
        "lapras",
        "swampert",
        "starmie",
        "rhydon",
        "medicham",
      ]
    `);
  });

  it('varies by seed and never repeats a species', () => {
    const teams = new Set<string>();
    for (let day = 1; day <= 30; day++) {
      const date = `2026-11-${String(day).padStart(2, '0')}`;
      const team = randomN(makeRng(dailySeed('summit', date, 'medium')), pool, {
        kind: 'random-n',
        n: 6,
      });
      expect(new Set(team.map((s) => s.speciesId)).size).toBe(6);
      teams.add(ids(team).join(','));
    }
    expect(teams.size).toBeGreaterThan(25);
  });

  it('honours weights and exclusions', () => {
    const heavy = pool.map((set, index) => ({ ...set, weight: index === 0 ? 1000 : 1 }));
    let hits = 0;
    for (let i = 0; i < 50; i++) {
      const team = randomN(makeRng(`w${i}`), heavy, { kind: 'random-n', n: 1 });
      if (team[0]!.id === heavy[0]!.id) hits++;
    }
    expect(hits).toBeGreaterThan(40);
    const excluded = randomN(
      makeRng('e'),
      heavy,
      { kind: 'random-n', n: 6 },
      {
        exclude: new Set([heavy[0]!.id]),
      },
    );
    expect(ids(excluded)).not.toContain(heavy[0]!.id);
  });

  it('fails clearly when the pool is too small', () => {
    expect(() => randomN(makeRng('s'), pool.slice(0, 3), { kind: 'random-n', n: 6 })).toThrow(
      /only 3 distinct species/,
    );
  });
});
