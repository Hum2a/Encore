import { describe, expect, it } from 'vitest';
import { dailySeed, practiceSeed } from '@encore/engine-core';
import {
  ANSWER_POOL,
  applyMove,
  atlasGameModule,
  atlasShareText,
  decode,
  distanceKm,
  encode,
  getCountry,
  initPlay,
  proximity01,
  resolveCountryQuery,
  searchCountries,
  validateSavedPlay,
} from './index.js';

describe('atlas data', () => {
  it('has a frozen answer pool', () => {
    expect(ANSWER_POOL.length).toBeGreaterThanOrEqual(180);
    const ids = new Set(ANSWER_POOL.map((c) => c.id));
    expect(ids.size).toBe(ANSWER_POOL.length);
  });

  it('pins golden border distances', () => {
    expect(distanceKm('FR', 'DE')).toBe(0);
    expect(distanceKm('JP', 'RU')).toBeLessThan(200);
    expect(distanceKm('JP', 'BR')).toBeGreaterThan(10_000);
    expect(proximity01(0)).toBe(1);
    expect(proximity01(12_500)).toBe(0);
    expect(proximity01(100)).toBeGreaterThan(proximity01(3000));
  });

  it('resolves aliases', () => {
    expect(resolveCountryQuery('USA')?.id).toBe('US');
    expect(resolveCountryQuery('uk')?.id).toBe('GB');
    expect(resolveCountryQuery('Burma')?.id).toBe('MM');
    expect(resolveCountryQuery('UAE')?.id).toBe('AE');
    expect(searchCountries('unit').some((c) => c.id === 'US')).toBe(true);
  });
});

describe('atlas game module', () => {
  it('is deterministic for a daily seed', () => {
    const seed = dailySeed('atlas', '2026-10-15', 'medium');
    const a = atlasGameModule.generate({ seed, difficulty: 'medium' });
    const b = atlasGameModule.generate({ seed, difficulty: 'medium' });
    expect(a.puzzle.targetId).toBe(b.puzzle.targetId);
    expect(encode(a.puzzle)).toBe(encode(b.puzzle));
    expect(decode(encode(a.puzzle))).toEqual(a.puzzle);
  });

  it('has a unique trivial solution', () => {
    const { puzzle } = atlasGameModule.generate({
      seed: practiceSeed('atlas', 'fixture-a'),
      difficulty: 'medium',
    });
    expect(atlasGameModule.isUnique(puzzle)).toBe(true);
    expect(atlasGameModule.solve(puzzle, 2)).toEqual([{ countryId: puzzle.targetId }]);
  });

  it('rejects unknown and duplicate guesses', () => {
    const { puzzle } = atlasGameModule.generate({
      seed: practiceSeed('atlas', 'fixture-b'),
      difficulty: 'medium',
    });
    let state = initPlay(puzzle);
    expect(applyMove(state, { type: 'guess', countryId: 'ZZ' }).valid).toBe(false);
    const first = applyMove(state, { type: 'guess', countryId: 'BR' });
    expect(first.valid).toBe(true);
    state = first.state;
    expect(applyMove(state, { type: 'guess', countryId: 'BR' }).reason).toBe('duplicate');
  });

  it('wins on the correct country and shares without names', () => {
    const { puzzle } = atlasGameModule.generate({
      seed: practiceSeed('atlas', 'fixture-c'),
      difficulty: 'medium',
    });
    let state = initPlay(puzzle);
    const missId = ANSWER_POOL.find((c) => c.id !== puzzle.targetId)!.id;
    state = applyMove(state, { type: 'guess', countryId: missId }).state;
    state = applyMove(state, { type: 'guess', countryId: puzzle.targetId }).state;
    expect(state.status).toBe('won');
    expect(atlasGameModule.isSolved(state)).toBe(true);
    const share = atlasShareText(state, '2026-10-15');
    expect(share).toContain('Encore Atlas');
    expect(share).not.toContain(getCountry(puzzle.targetId).name);
    expect(share).toContain('🎯');
  });

  it('give-up loses and validates restored play', () => {
    const { puzzle } = atlasGameModule.generate({
      seed: practiceSeed('atlas', 'fixture-d'),
      difficulty: 'medium',
    });
    let state = initPlay(puzzle);
    state = applyMove(state, { type: 'hint' }).state;
    expect(state.hints).toEqual([getCountry(puzzle.targetId).continent]);
    state = applyMove(state, { type: 'give-up' }).state;
    expect(state.status).toBe('lost');
    expect(atlasGameModule.isFailed?.(state)).toBe(true);
    expect(validateSavedPlay(puzzle, state)).toBe(true);
  });

  it('enumerates catalogue tokens', () => {
    const token = 'atlas-cat-v1-medium-0000';
    const { puzzle } = atlasGameModule.generate({
      seed: practiceSeed('atlas', token),
      difficulty: 'medium',
    });
    expect(puzzle.targetId).toBe(ANSWER_POOL[0]!.id);
  });
});
