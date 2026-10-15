import { describe, expect, it } from 'vitest';
import {
  CHUNK_RELOAD_SESSION_KEY,
  engineRecoveryCopy,
  staleChunkReloadTried,
  turnSummaryText,
} from './a11y-helpers.js';

describe('engineRecoveryCopy', () => {
  it('explains offline engine_unavailable without encouraging a useless deploy reload', () => {
    const copy = engineRecoveryCopy('engine_unavailable', { offline: true });
    expect(copy.title).toMatch(/could not load/i);
    expect(copy.body).toMatch(/offline/i);
    expect(copy.preferPageReload).toBe(false);
    expect(copy.action).toBe('Try again');
  });

  it('explains when the one-shot stale-chunk reload already ran', () => {
    const copy = engineRecoveryCopy('engine_unavailable', { reloadAlreadyTried: true });
    expect(copy.body).toMatch(/automatic refresh/i);
    expect(copy.preferPageReload).toBe(true);
    expect(copy.action).toBe('Reload page');
  });

  it('gives first-chance stale-chunk copy', () => {
    const copy = engineRecoveryCopy('engine_unavailable');
    expect(copy.body).toMatch(/out of date|update/i);
    expect(copy.preferPageReload).toBe(false);
  });

  it('covers timeout and generic codes', () => {
    expect(engineRecoveryCopy('timeout').body).toMatch(/stalled|timed/i);
    expect(engineRecoveryCopy('engine_crash').body).toContain('engine_crash');
  });
});

describe('staleChunkReloadTried', () => {
  it('reads the session flag', () => {
    const store = {
      getItem: (key: string) => (key === CHUNK_RELOAD_SESSION_KEY ? '1' : null),
    };
    expect(staleChunkReloadTried(store)).toBe(true);
    expect(staleChunkReloadTried({ getItem: () => null })).toBe(false);
  });
});

describe('turnSummaryText', () => {
  it('returns empty for no groups', () => {
    expect(turnSummaryText([])).toBe('');
    expect(turnSummaryText([[1, []]])).toBe('');
  });

  it('summarizes the latest turn for screen readers', () => {
    expect(
      turnSummaryText([
        [0, ['Go! Jolteon!']],
        [1, ['Jolteon used Thunderbolt!', 'It was super effective!']],
      ]),
    ).toBe('Turn 1: Jolteon used Thunderbolt! It was super effective!');
  });

  it('labels turn 0 as Start', () => {
    expect(turnSummaryText([[0, ['The battle began!']]])).toBe('Start: The battle began!');
  });
});
