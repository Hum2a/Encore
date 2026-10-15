import { dailySeed, practiceSeed } from '@encore/engine-core';
import { describe, expect, it } from 'vitest';
import { craftBattle } from './__fixtures__/records.js';
import { battleSetup } from './battle-setup.js';
import { decodeSummit, encodeSummit } from './encode.js';
import { generateSummit, levelUp, puzzleContext } from './generate.js';
import { battlePayload } from './platform.js';
import { summitContent } from './registry/content.js';
import { DEFAULT_TIER_AI, SUMMIT_TIERS, TIER_LEVEL_BOOST, tierAi } from './registry/difficulty.js';
import { createSummitModule, summitGameModule } from './summit-module.js';
import { generateAtTier, puzzleTier, withTier } from './tier.js';
import type { SummitPuzzle } from './types.js';
import { verifyBattleSubmission } from './verify.js';

const DATE = '2026-11-02';
const daily = (tier: (typeof SUMMIT_TIERS)[number]) =>
  summitGameModule.generate({
    seed: dailySeed('summit', DATE, tier),
    difficulty: tier,
    date: DATE,
  }).puzzle;

describe('difficulty tiers', () => {
  it('offers easy, medium and hard and rejects anything else', () => {
    expect(summitGameModule.difficulties).toEqual(['easy', 'medium', 'hard']);
    expect(() => summitGameModule.generate({ seed: 'x', difficulty: 'expert' as 'hard' })).toThrow(
      /Unknown Summit difficulty/,
    );
  });

  it('gives every tier of a date the same six and seeds; only the tier differs', () => {
    const medium = daily('medium');
    const pinned = generateSummit(
      summitContent,
      'summit',
      dailySeed('summit', DATE, 'medium'),
      DATE,
    ).puzzle;
    expect(medium).toEqual(pinned);
    expect(medium.tier).toBeUndefined();
    for (const tier of ['easy', 'hard'] as const) {
      const puzzle = daily(tier);
      expect(puzzle.tier).toBe(tier);
      expect({ ...puzzle, tier: undefined }).toEqual({ ...medium, tier: undefined });
      expect(summitGameModule.gradeDifficulty(puzzle).band).toBe(tier);
    }
  });

  it('keeps medium encodings unchanged and round-trips the tier suffix', () => {
    const medium = daily('medium');
    expect(encodeSummit(medium)).not.toMatch(/\|[eh]$/);
    const hard = daily('hard');
    expect(encodeSummit(hard)).toBe(`${encodeSummit(medium)}|h`);
    expect(encodeSummit(daily('easy'))).toBe(`${encodeSummit(medium)}|e`);
    expect(decodeSummit(summitContent, encodeSummit(hard))).toEqual(hard);
    expect(() => decodeSummit(summitContent, `${encodeSummit(medium)}|x`)).toThrow();
    expect(puzzleTier(withTier(hard, 'medium'))).toBe('medium');
    expect('tier' in withTier(hard, 'medium')).toBe(false);
  });

  it('changes the trainer AI, and on hard the trainer levels, in the battle setup', () => {
    const medium = battleSetup(daily('medium'), 0);
    const easy = battleSetup(daily('easy'), 0);
    const hard = battleSetup(daily('hard'), 0);
    expect(medium.p2.ai.profile).toBe('greedy');
    expect(easy.p2.ai).toEqual({ ...DEFAULT_TIER_AI.easy, seed: medium.p2.ai.seed });
    expect(hard.p2.ai).toEqual({ ...DEFAULT_TIER_AI.hard, seed: medium.p2.ai.seed });
    expect({ ...easy, p2: { ...easy.p2, ai: null } }).toEqual({
      ...medium,
      p2: { ...medium.p2, ai: null },
    });
    expect(hard.p1).toEqual(medium.p1);
    expect(hard.p2.team.map((s) => s.level)).toEqual(
      medium.p2.team.map((s) => (s.level ?? 100) + TIER_LEVEL_BOOST.hard),
    );
    expect(hard.p2.team.map((s) => ({ ...s, level: 0 }))).toEqual(
      medium.p2.team.map((s) => ({ ...s, level: 0 })),
    );
  });

  it('shows the hard trainer at its boosted levels and stats everywhere', () => {
    const medium = puzzleContext(summitContent, daily('medium')).trainer.team;
    const hard = puzzleContext(summitContent, daily('hard')).trainer.team;
    hard.forEach((set, i) => {
      expect(set.level).toBe(medium[i]!.level + 5);
      expect(set.stats.spe).toBeGreaterThan(medium[i]!.stats.spe);
    });
    expect(levelUp(medium[0]!, 0, 3)).toEqual(medium[0]);
  });

  it('lets content override a tier and keeps medium as the trainer AI', () => {
    const base = { profile: 'heuristic' as const, params: { mistake: 0.2 } };
    expect(tierAi(base, 'medium')).toBe(base);
    expect(tierAi(base, 'hard')).toEqual(DEFAULT_TIER_AI.hard);
    const custom = { profile: 'random' as const };
    expect(tierAi(base, 'easy', { easy: custom })).toBe(custom);
  });

  it('practice tiers share the token six as well', () => {
    const seed = practiceSeed('summit', 'tiers');
    const easy = generateAtTier(summitContent, 'summit', seed, 'easy').puzzle;
    const hard = generateAtTier(summitContent, 'summit', seed, 'hard').puzzle;
    expect(easy.teamSetIds).toEqual(hard.teamSetIds);
    expect(easy.tier).toBe('easy');
  });

  it('verifies a tier play only at its own difficulty', () => {
    const mod = createSummitModule('summit');
    const finish = (puzzle: SummitPuzzle) => {
      let state = mod.applyMove(mod.init(puzzle), { type: 'start' }).state;
      for (const record of craftBattle({
        turn: 9,
        outcome: 'won',
        rFainted: [0, 1, 2, 3, 4, 5],
        pFainted: [0],
        pHp: 0.5,
      })) {
        state = mod.applyMove(state, { type: 'turn', record }).state;
      }
      return battlePayload(state)!;
    };
    const hard = finish(daily('hard'));
    const run = (difficulty?: string) =>
      verifyBattleSubmission({
        gameId: 'summit',
        mode: 'daily',
        date: DATE,
        submission: hard,
        ...(difficulty ? { difficulty } : {}),
      });
    expect(run('hard').ok).toBe(true);
    expect(run()).toEqual({ ok: false, error: 'puzzle tier does not match the play difficulty' });
    expect(run('expert')).toEqual({ ok: false, error: 'unknown difficulty expert' });
    // A staff override (a medium puzzle) applies to every tier.
    const override = encodeSummit(withTier(daily('hard'), 'medium'));
    expect(
      verifyBattleSubmission({
        gameId: 'summit',
        mode: 'daily',
        date: DATE,
        submission: hard,
        difficulty: 'hard',
        officialEncoded: override,
      }).ok,
    ).toBe(true);
  });
});
