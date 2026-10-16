import type { CoachAdvice, HallOfFameEntry } from '@encore/game-summit';
import { describe, expect, it } from 'vitest';
import {
  lastWinForChallenge,
  matchLeadSpeciesOnTeam,
  sameLeadAsLastWin,
  softRecommendedLead,
} from './lead-hints.js';

const advice = (picks: CoachAdvice['picks']): CoachAdvice => ({
  against: 'Pikachu',
  picks,
});

describe('softRecommendedLead', () => {
  it('returns the top pick when it differs from the current lead', () => {
    const hint = softRecommendedLead(
      advice([
        { slot: 2, species: 'Swampert', score: 2.5, reasons: ['Hits Pikachu super effectively.'] },
        { slot: 0, species: 'Blissey', score: 0, reasons: [] },
      ]),
      0,
    );
    expect(hint).toEqual({
      slot: 2,
      species: 'Swampert',
      reason: 'Hits Pikachu super effectively.',
    });
  });

  it('returns null when the current lead is already the tip', () => {
    expect(
      softRecommendedLead(
        advice([{ slot: 1, species: 'Gengar', score: 3, reasons: ['Fast.'] }]),
        1,
      ),
    ).toBeNull();
  });

  it('returns null when the tip score is weak', () => {
    expect(
      softRecommendedLead(
        advice([{ slot: 1, species: 'Gengar', score: 0.4, reasons: ['Meh.'] }]),
        0,
      ),
    ).toBeNull();
  });
});

describe('same lead as last win', () => {
  const entry = (partial: Partial<HallOfFameEntry> = {}): HallOfFameEntry => ({
    id: 'a',
    mode: 'daily',
    day: '2026-11-02',
    challengeId: 'summit-inverse',
    contentVersion: 1,
    teamSetIds: ['a', 'b', 'c', 'd', 'e', 'f'],
    lead: 1,
    turns: 20,
    left: 4,
    score: 800,
    wonAt: '2026-11-02T12:00:00.000Z',
    ...partial,
  });

  it('prefers non-practice wins', () => {
    const entries = [
      entry({ id: 'p', mode: 'practice', wonAt: '2026-11-03T12:00:00.000Z' }),
      entry({ id: 'd', mode: 'daily', wonAt: '2026-11-02T12:00:00.000Z' }),
    ];
    expect(lastWinForChallenge(entries, 'summit-inverse')?.id).toBe('d');
  });

  it('matches a lead species still on the six', () => {
    const team = [
      { species: 'Venusaur' },
      { species: 'Charizard' },
      { species: 'Blastoise' },
    ];
    expect(matchLeadSpeciesOnTeam(team, 'Charizard')).toBe(1);
    expect(matchLeadSpeciesOnTeam(team, 'Mewtwo')).toBeNull();
    expect(
      sameLeadAsLastWin([entry()], 'summit-inverse', team, 'Charizard'),
    ).toEqual({ slot: 1, species: 'Charizard' });
    expect(sameLeadAsLastWin([entry()], 'summit-inverse', team, 'Mewtwo')).toBeNull();
  });
});
