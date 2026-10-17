import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ATLAS_COACH_KEY,
  atlasCompassShareText,
  bearingDegrees,
  closestMiss,
  coachDismissed,
  compassPoint,
  dismissCoach,
  distanceBand,
  filterCountrySuggestions,
  heatStep,
  isAtlasPracticePath,
  isoWeekKey,
  readWeekSolved,
  rememberWeekSolved,
} from './atlas-prefs';

const friday = new Date('2026-10-16T12:00:00Z');

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => {
      data.delete(key);
    },
    setItem: (key, value) => {
      data.set(key, value);
    },
  };
}

beforeEach(() => {
  vi.stubGlobal('localStorage', memoryStorage());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('atlas distance and heat', () => {
  it('bands neighbouring, same region, and far', () => {
    expect(distanceBand(0)).toBe('neighbouring');
    expect(distanceBand(250)).toBe('neighbouring');
    expect(distanceBand(251)).toBe('same region');
    expect(distanceBand(4000)).toBe('same region');
    expect(distanceBand(4001)).toBe('far');
  });

  it('labels heat in five steps, 1 far and 5 close', () => {
    expect(heatStep(0)).toBe(1);
    expect(heatStep(0.19)).toBe(1);
    expect(heatStep(0.2)).toBe(2);
    expect(heatStep(0.4)).toBe(3);
    expect(heatStep(0.6)).toBe(4);
    expect(heatStep(0.8)).toBe(5);
    expect(heatStep(1)).toBe(5);
  });

  it('picks the closest miss', () => {
    const miss = closestMiss([
      { countryId: 'BR', distanceKm: 9000, proximity01: 0.1, correct: false },
      { countryId: 'FR', distanceKm: 120, proximity01: 0.9, correct: false },
      { countryId: 'JP', distanceKm: 0, proximity01: 1, correct: true },
    ]);
    expect(miss?.countryId).toBe('FR');
    expect(closestMiss([])).toBeNull();
  });
});

describe('atlas search and practice week', () => {
  it('filters suggestions by continent and exclusion', () => {
    const europe = filterCountrySuggestions('united', 'Europe', new Set());
    expect(europe.some((c) => c.id === 'GB')).toBe(true);
    expect(europe.some((c) => c.id === 'US')).toBe(false);
    const hidden = filterCountrySuggestions('united', 'Europe', new Set(['GB']));
    expect(hidden.some((c) => c.id === 'GB')).toBe(false);
    const oceania = filterCountrySuggestions('', 'Oceania', new Set());
    expect(oceania.length).toBeGreaterThan(0);
    expect(oceania.every((c) => c.continent === 'Oceania')).toBe(true);
    expect(filterCountrySuggestions('', null, new Set())).toEqual([]);
  });

  it('keeps solved countries for the current UTC week only', () => {
    expect(isoWeekKey(friday)).toBe('2026-W42');
    expect(rememberWeekSolved('FR', friday)).toEqual(['FR']);
    expect(readWeekSolved(friday)).toEqual(['FR']);
    expect(readWeekSolved(new Date('2026-10-19T00:00:00Z'))).toEqual([]);
  });

  it('treats practice paths and the coach flag as local', () => {
    expect(isAtlasPracticePath('/atlas/practice')).toBe(true);
    expect(isAtlasPracticePath('/atlas/practice/')).toBe(true);
    expect(isAtlasPracticePath('/atlas')).toBe(false);
    expect(coachDismissed()).toBe(false);
    dismissCoach();
    expect(localStorage.getItem(ATLAS_COACH_KEY)).toBe('1');
    expect(coachDismissed()).toBe(true);
  });
});

describe('atlas compass share', () => {
  it('uses bearings and hides country names until asked', () => {
    expect(compassPoint(bearingDegrees([0, 0], [0, 10]))).toBe('N');
    expect(compassPoint(bearingDegrees([0, 0], [10, 0]))).toBe('E');
    expect(compassPoint(bearingDegrees([0, 0], [0, -10]))).toBe('S');
    expect(compassPoint(bearingDegrees([0, 0], [-10, 0]))).toBe('W');

    const guesses = [
      { countryId: 'FR', distanceKm: 9000, proximity01: 0.2, correct: false },
      { countryId: 'JP', distanceKm: 0, proximity01: 1, correct: true },
    ];
    const hidden = atlasCompassShareText(guesses, 'JP', false);
    expect(hidden).toContain('Encore Atlas');
    expect(hidden).not.toContain('France');
    expect(hidden).not.toContain('Japan');
    const named = atlasCompassShareText(guesses, 'JP', true);
    expect(named).toContain('France');
    expect(named).not.toContain('Japan');
  });
});
