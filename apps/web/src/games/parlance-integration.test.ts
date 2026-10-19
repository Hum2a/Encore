import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  applyMove,
  initPlay,
  PARLANCE_BAND_COUNTS,
  resolveLanguageName,
} from '@encore/game-parlance';
import { catalogueVersionForGame } from '../lib/catalogue-progress.js';
import {
  curatedCataloguePuzzleId,
  hasGameCatalogue,
  isCuratedCatalogueToken,
} from '../lib/catalogue.js';
import { computePlayProgressScore } from '../lib/progress-score.js';
import { getHostAdapter, type HostContext } from '../routes/host-adapters/index.js';
import {
  commitParlancePar,
  readParlancePar,
  readParlanceRecent,
  rememberParlanceGuess,
} from './parlance-day.js';

beforeEach(() => {
  for (const name of ['localStorage', 'sessionStorage']) {
    const values = new Map<string, string>();
    vi.stubGlobal(name, {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    });
  }
});

describe('Parlance platform integration', () => {
  it('uses bounded catalogue ids and its own progress version', () => {
    expect(hasGameCatalogue('parlance')).toBe(true);
    expect(catalogueVersionForGame('parlance')).toBe('parlance-v1');
    expect(isCuratedCatalogueToken('parlance-cat-v1-easy-0000')).toBe(true);
    expect(curatedCataloguePuzzleId('parlance-cat-v1-medium-0000')).toBe(
      PARLANCE_BAND_COUNTS.easy + 1,
    );
    expect(curatedCataloguePuzzleId('parlance-cat-v1-hard-9999')).toBeNull();
    expect(isCuratedCatalogueToken('parlance-cat-v2-easy-0000')).toBe(false);
  });
  it('separates saves by mode and difficulty and keeps curated Next in its queue', () => {
    const adapter = getHostAdapter('parlance');
    const context: HostContext = {
      gameId: 'parlance',
      mode: 'archive',
      date: '2026-10-18',
      difficulty: 'hard',
      practiceToken: null,
      searchParams: new URLSearchParams(),
    };
    expect(adapter.storageKey!(context)).toBe('parlance:archive:2026-10-18:hard');
    expect(adapter.defaultDifficulty('invalid')).toBe('easy');
    expect(
      adapter.nextIsRandomPractice!({
        ...context,
        mode: 'practice',
        practiceToken: 'parlance-cat-v1-easy-0000',
      }),
    ).toBe(false);
    expect(
      adapter.difficultyChange!('medium', {
        ...context,
        mode: 'practice',
        practiceToken: 'random',
      }),
    ).toEqual({ navigate: '/parlance/practice?difficulty=medium' });
    expect(
      computePlayProgressScore('parlance', { guesses: [{}, {}], hints: ['x'], status: 'playing' }),
    ).toBeGreaterThan(0);
  });
  it('keeps recent guesses and adaptive par separate from other tree games', () => {
    localStorage.setItem('encore:stack-par', JSON.stringify({ easy: { par: 19, stamp: 'other' } }));
    expect(readParlancePar('easy')).toBe(6);
    const english = resolveLanguageName('eng')!;
    const state = applyMove(
      initPlay({
        version: 1,
        contentVersion: 1,
        targetId: english.id,
        difficulty: 'easy',
        maxGuesses: 20,
      }),
      { type: 'guess', languageId: english.id },
    ).state;
    const par = commitParlancePar(state, 'same-attempt');
    expect(commitParlancePar(state, 'same-attempt')).toBe(par);
    expect(localStorage.getItem('encore:stack-par')).toContain('19');
    rememberParlanceGuess(english.id);
    rememberParlanceGuess(english.id);
    expect(readParlanceRecent()).toEqual([english.id]);
    expect(sessionStorage.getItem('encore:stack-recent')).toBeNull();
    localStorage.setItem('encore:parlance-par', 'broken json');
    expect(readParlancePar('easy')).toBe(6);
  });
});
