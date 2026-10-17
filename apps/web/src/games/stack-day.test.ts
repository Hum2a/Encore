import { beforeEach, expect, it, vi } from 'vitest';
import { applyMove, initPlay } from '@encore/game-stack';
import { commitStackPar, readStackPar, readStackRecent, rememberStackGuess } from './stack-day.js';

beforeEach(() => {
  for (const name of ['localStorage', 'sessionStorage']) {
    const values = new Map<string, string>();
    vi.stubGlobal(name, {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
      clear: () => values.clear(),
    });
  }
});
it('keeps Stack recent chips separate from Kinship and deduplicates safely', () => {
  sessionStorage.setItem('encore:kinship-recent', '["untouched"]');
  rememberStackGuess('react');
  rememberStackGuess('python');
  rememberStackGuess('react');
  expect(readStackRecent()).toEqual(['react', 'python']);
  expect(sessionStorage.getItem('encore:kinship-recent')).toBe('["untouched"]');
  sessionStorage.setItem('encore:stack-recent', 'broken json');
  expect(readStackRecent()).toEqual([]);
});
it('updates local par once per completed win and ignores losses or corrupt preferences', () => {
  const state = initPlay({
    version: 1,
    contentVersion: 1,
    targetId: 'react',
    difficulty: 'easy',
    maxGuesses: 20,
  });
  expect(readStackPar('easy')).toBe(6);
  expect(commitStackPar(state, 'round')).toBe(6);
  const won = applyMove(state, { type: 'guess', technologyId: 'react' }).state;
  expect(commitStackPar(won, 'round')).toBe(4);
  expect(commitStackPar(won, 'round')).toBe(4);
  expect(readStackPar('medium')).toBe(9);
  localStorage.setItem('encore:stack-par', '{"easy":{"par":999}}');
  expect(readStackPar('easy')).toBe(6);
  localStorage.setItem('encore:stack-par', 'null');
  expect(readStackPar('easy')).toBe(6);
});
