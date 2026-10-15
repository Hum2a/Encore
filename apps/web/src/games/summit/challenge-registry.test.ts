import { summitContent } from '@encore/game-summit';
import {
  SUMMIT_CHALLENGES,
  isChallengeDay,
  nextChallengeDay,
  summitChallengeIds,
} from '@encore/game-summit/challenges';
import { describe, expect, it } from 'vitest';
import { offDayReason } from '../../routes/host-adapters/summit.js';
import { getGameIntro } from '../game-intros.js';
import {
  getPlayerCatalogEntry,
  isKnownGame,
  isSummitGameId,
  loadGameModule,
  summitCatalogEntries,
} from '../registry.js';
import { SUMMIT_GENERATORS } from '../../workers/summit-generators.js';
import { STAGE_IDS } from './slots/stage.js';

/**
 * S12 acceptance: a new trainer challenge is content only. `summit:content`
 * writes the challenge manifest (`run-content.test.ts` proves a new challenge
 * lands there), and everything in the app shell derives from it.
 */
describe('Summit challenges come from content', () => {
  const ids = summitChallengeIds();

  it('lists the launch, trainer-of-the-week, twist and draft challenges', () => {
    expect(ids[0]).toBe('summit');
    expect(ids).toEqual(
      expect.arrayContaining([
        'summit-lance',
        'summit-steven',
        'summit-wallace',
        'summit-blue',
        'summit-draft',
        'summit-inverse',
        'summit-little-cup',
        'summit-monotype',
        'summit-random',
        'summit-hail',
      ]),
    );
  });

  it.each(summitChallengeIds())('%s has a catalog entry, module, intro and stage', async (id) => {
    expect(isSummitGameId(id)).toBe(true);
    expect(isKnownGame(id)).toBe(true);
    expect(getPlayerCatalogEntry(id)).toMatchObject({
      family: 'pokemon-battle',
      status: 'live',
    });
    expect(getPlayerCatalogEntry(id)?.betaFlag).toBeUndefined();
    expect(getGameIntro(id)?.steps.length).toBeGreaterThan(0);
    const mod = await loadGameModule(id);
    expect(mod.id).toBe(id);
    // The generate worker builds its daily puzzle too.
    const generator = await SUMMIT_GENERATORS[id]!();
    expect(generator.generate({ seed: `${id}-test`, difficulty: 'medium' }).puzzle).toBeTruthy();
    const challenge = summitContent.latest('challenge', id)!;
    const location = summitContent.get('location', challenge.location);
    expect(STAGE_IDS).toContain(location.stage);
  });

  it('derives catalog copy from the manifest for any challenge id', () => {
    const [entry] = summitCatalogEntries(['summit-lance']);
    expect(entry).toMatchObject({
      displayName: "Lance at Dragon's Den",
      genre: 'Trainer of the week',
    });
    expect(entry!.blurb).toMatch(/Lance/);
  });

  it('keeps weekly challenges to their days, with the next visit on other days', () => {
    // Rotation from 2026-11-02 (Monday): Lance has week 0 of 4.
    expect(isChallengeDay('summit-lance', '2026-11-04')).toBe(true);
    expect(isChallengeDay('summit-lance', '2026-11-10')).toBe(false);
    expect(nextChallengeDay('summit-lance', '2026-11-10')).toBe('2026-11-30');
    expect(offDayReason('summit-lance', '2026-11-10', '2026-11-10')).toMatch(
      /Lance isn't here on today. Next visit: 2026-11-30/,
    );
    expect(offDayReason('summit-lance', '2026-11-03', '2026-11-03')).toBeNull();
    // Before the first scheduled day every day is a beta preview day.
    expect(isChallengeDay('summit-lance', '2026-10-20')).toBe(true);
    // The flagship and the draft run every day.
    expect(isChallengeDay('summit', '2026-11-10')).toBe(true);
    expect(isChallengeDay('summit-draft', '2026-11-10')).toBe(true);
    expect(SUMMIT_CHALLENGES.every((c) => c.blurb.length > 0)).toBe(true);
  });
});
