import { dailySeed } from '@encore/engine-core';
import { describe, expect, it } from 'vitest';
import { craftBattle } from './__fixtures__/records.js';
import { autoDraft, coachAdvice } from './coach.js';
import { generateSummit, puzzleContext } from './generate.js';
import { toJournal, validateJournalShape } from './journal.js';
import { battlePayload } from './platform.js';
import { summitContent } from './registry/content.js';
import { battleScore, resultFromState } from './score.js';
import { summitGameModule } from './summit-module.js';
import type { SummitMove, SummitPlayState } from './types.js';
import { verifyBattleSubmission } from './verify.js';

const DATE = '2026-11-02';
const { puzzle } = generateSummit(
  summitContent,
  'summit',
  dailySeed('summit', DATE, 'medium'),
  DATE,
);
const context = puzzleContext(summitContent, puzzle);
const run = (...moves: SummitMove[]) =>
  moves.reduce<SummitPlayState>(
    (state, move) => summitGameModule.applyMove(state, move).state,
    summitGameModule.init(puzzle),
  );

describe('coach', () => {
  it("suggests up to three leads against Red's Pikachu, with reasons", () => {
    const advice = coachAdvice(context.team, context.trainer, 3);
    expect(advice.against).toBe('Pikachu');
    expect(advice.picks.length).toBeGreaterThan(0);
    expect(advice.picks.length).toBeLessThanOrEqual(3);
    const scores = advice.picks.map((p) => p.score);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
    expect(advice.picks[0]!.reasons.length).toBeGreaterThan(0);
    expect(advice.picks.every((p) => context.team[p.slot]!.species === p.species)).toBe(true);
  });

  it('flips matchups in inverse battles', () => {
    const normal = coachAdvice(context.team, context.trainer, 3);
    const inverse = coachAdvice(context.team, context.trainer, 3, [{ kind: 'inverse' }]);
    expect(inverse.picks.map((p) => p.slot)).not.toEqual(normal.picks.map((p) => p.slot));
  });

  it('averages over the whole team when the lead is not fixed', () => {
    const advice = coachAdvice(
      context.team,
      {
        ...context.trainer,
        lead: { policy: 'random-seeded' },
      },
      3,
    );
    expect(advice.against).toBeNull();
    expect(advice.picks[0]!.reasons[0]).toMatch(/Average matchup across 6/);
  });

  it('is journaled before the battle and costs 25 points, checked on the server', () => {
    expect(summitGameModule.applyMove(run({ type: 'start' }), { type: 'coach' }).valid).toBe(false);
    let state = run({ type: 'coach' }, { type: 'start' });
    expect(state.coached).toBe(true);
    for (const record of craftBattle({
      turn: 9,
      outcome: 'won',
      rFainted: [0, 1, 2, 3, 4, 5],
      pFainted: [0],
      pHp: 0.5,
    })) {
      state = summitGameModule.applyMove(state, { type: 'turn', record }).state;
    }
    const journal = toJournal(state);
    expect(journal.coached).toBe(true);
    expect(validateJournalShape(journal).ok).toBe(true);
    const score = battleScore(resultFromState(state)!);
    expect(score.breakdown.coach).toBe(-25);
    const verified = verifyBattleSubmission({
      gameId: 'summit',
      mode: 'daily',
      date: DATE,
      submission: battlePayload(state)!,
    });
    expect(verified).toMatchObject({ ok: true, battle: { coached: true, score: score.score } });
    expect(validateJournalShape({ ...journal, coached: false }).ok).toBe(false);
  });

  it('drafts the six with the best average matchup (the balance bot)', () => {
    const offer = summitContent.get('pool', 'gen3-classic@1').sets.slice(0, 12);
    const picks = autoDraft(offer, context.trainer, 3, 6);
    expect(picks).toHaveLength(6);
    expect(new Set(picks).size).toBe(6);
    expect(picks.every((i) => i >= 0 && i < 12)).toBe(true);
    expect(autoDraft(offer, context.trainer, 3, 6)).toEqual(picks);
  });
});

