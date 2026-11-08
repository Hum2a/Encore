import { describe, expect, it } from 'vitest';
import { isChallengeDay, SUMMIT_CHALLENGES } from '@encore/game-summit/challenges';
import { filterBattleChallenges } from './battle-catalogue.js';

describe('battle catalogue filters', () => {
  const all = { query: '', generation: 'all', series: 'all' };
  it('finds a trainer from every region independently of battle rules', () => {
    for (const region of [
      'Kanto',
      'Johto',
      'Hoenn',
      'Sinnoh',
      'Unova',
      'Kalos',
      'Alola',
      'Galar',
      'Paldea',
    ]) {
      expect(
        filterBattleChallenges(SUMMIT_CHALLENGES, { ...all, region }).length,
        region,
      ).toBeGreaterThan(0);
    }
    const galarGen9 = filterBattleChallenges(SUMMIT_CHALLENGES, {
      ...all,
      region: 'Galar',
      generation: 'gen9',
    });
    expect(galarGen9.every((c) => c.trainer.id === 'leon' && c.ruleset === 'gen9')).toBe(true);
    expect(galarGen9.map((c) => c.id).sort()).toEqual(['summit-leon', 'summit-mythical']);
  });
  it('finds trainers regardless of case or whitespace', () => {
    const results = filterBattleChallenges(SUMMIT_CHALLENGES, { ...all, query: '  CYNTHIA ' });
    expect(results.length).toBeGreaterThan(0);
    expect(results.every((c) => c.trainer.name === 'Cynthia')).toBe(true);
  });
  it('combines generation and challenge type', () => {
    const results = filterBattleChallenges(SUMMIT_CHALLENGES, {
      ...all,
      generation: 'gen3',
      series: 'draft',
    });
    expect(results.length).toBeGreaterThan(0);
    expect(results.every((c) => c.ruleset === 'gen3' && c.series === 'draft')).toBe(true);
    expect(filterBattleChallenges(SUMMIT_CHALLENGES, { ...all, query: 'no such trainer' })).toEqual(
      [],
    );
  });

  it('filters playable today and unfinished saves', () => {
    const today = '2026-11-04';
    const onToday = filterBattleChallenges(SUMMIT_CHALLENGES, {
      ...all,
      quick: 'playable-today',
      today,
    });
    expect(onToday.length).toBeGreaterThan(0);
    expect(onToday.every((c) => isChallengeDay(c.id, today))).toBe(true);

    const rows = [
      {
        key: 'summit-lance:daily:2026-11-02:medium',
        value: {
          playState: { phase: 'battle', outcome: null },
          difficulty: 'medium',
        },
      },
    ];
    const unfinished = filterBattleChallenges(SUMMIT_CHALLENGES, {
      ...all,
      quick: 'unfinished',
      playRows: rows,
    });
    expect(unfinished.map((c) => c.id)).toEqual(['summit-lance']);
    expect(new Set(unfinished.map((c) => c.id)).size).toBe(unfinished.length);
  });
});
