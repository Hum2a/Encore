import { latestChallenge } from '@encore/game-summit/challenges';
import { describe, expect, it } from 'vitest';
import {
  challengeLegalityHint,
  genQuirkCard,
  ruleCardsForChallenge,
  rulesetGlanceTags,
  upcomingChallengeDays,
} from './rule-cards.js';

describe('rulesetGlanceTags', () => {
  it('tags inverse, gen and twist markers', () => {
    const inverse = latestChallenge('summit-inverse')!;
    expect(rulesetGlanceTags(inverse)).toEqual(
      expect.arrayContaining(['Gen 3', 'Inverse']),
    );
  });

  it('tags World Tour gen9 and hail', () => {
    const leon = latestChallenge('summit-leon')!;
    expect(rulesetGlanceTags(leon)).toEqual(
      expect.arrayContaining(['Gen 9', 'World Tour']),
    );
    const hail = latestChallenge('summit-hail')!;
    expect(rulesetGlanceTags(hail)).toContain('Hail');
  });

  it('tags Little Cup and monotype', () => {
    expect(rulesetGlanceTags(latestChallenge('summit-little-cup')!)).toContain('Little Cup');
    expect(rulesetGlanceTags(latestChallenge('summit-monotype')!)).toContain('Monotype');
  });
});

describe('ruleCardsForChallenge', () => {
  it('builds inverse bullets', () => {
    const cards = ruleCardsForChallenge(latestChallenge('summit-inverse')!);
    const inverse = cards.find((c) => c.id === 'inverse');
    expect(inverse?.bullets.length).toBeGreaterThanOrEqual(2);
    expect(inverse?.bullets[0]).toMatch(/flipped|upside/i);
  });

  it('builds World Tour no Mega / Z / Dyna / Tera card', () => {
    const cards = ruleCardsForChallenge(latestChallenge('summit-leon')!);
    const tour = cards.find((c) => c.id === 'world-tour');
    expect(tour?.bullets.join(' ')).toMatch(/Mega/);
    expect(tour?.bullets.join(' ')).toMatch(/Z-Moves/);
    expect(tour?.bullets.join(' ')).toMatch(/Dynamax/);
    expect(tour?.bullets.join(' ')).toMatch(/Terastallization/);
  });

  it('builds rain and hail cards', () => {
    expect(
      ruleCardsForChallenge(latestChallenge('summit-wallace-rain')!).some((c) => c.id === 'rain'),
    ).toBe(true);
    expect(ruleCardsForChallenge(latestChallenge('summit-hail')!).some((c) => c.id === 'hail')).toBe(
      true,
    );
  });

  it('adds Gen 1 quirks for Kanto', () => {
    const cards = ruleCardsForChallenge(latestChallenge('summit-kanto')!);
    expect(cards.some((c) => c.id === 'gen1-quirks')).toBe(true);
    expect(genQuirkCard('gen2')?.id).toBe('gen2-quirks');
    expect(genQuirkCard('gen3')).toBeNull();
  });
});

describe('challengeLegalityHint', () => {
  it('mentions gen9 bans for World Tour', () => {
    const hint = challengeLegalityHint(latestChallenge('summit-leon')!);
    expect(hint).toMatch(/Legal in this challenge/);
    expect(hint).toMatch(/Mega/);
  });
});

describe('upcomingChallengeDays', () => {
  it('lists the next official Lance days from an off day', () => {
    const days = upcomingChallengeDays('summit-lance', '2026-11-10', 2);
    expect(days[0]).toBe('2026-11-30');
    expect(days.length).toBe(2);
    expect(days[1]! > days[0]!).toBe(true);
  });
});
