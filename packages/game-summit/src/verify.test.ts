import { dailySeed, practiceSeed } from '@encore/engine-core';
import { describe, expect, it } from 'vitest';
import { craftBattle, craftRecord } from './__fixtures__/records.js';
import { encodeSummit } from './encode.js';
import { generateSummit } from './generate.js';
import { battlePayload } from './platform.js';
import { summitContent } from './registry/content.js';
import { battleScore, resultFromState } from './score.js';
import { summitGameModule } from './summit-module.js';
import type { SummitPlayState, SummitPuzzle } from './types.js';
import { verifyBattleSubmission, type BattleSubmission } from './verify.js';

const DATE = '2026-11-02';
const official = generateSummit(
  summitContent,
  'summit',
  dailySeed('summit', DATE, 'medium'),
  DATE,
).puzzle;
const practice = generateSummit(summitContent, 'summit', practiceSeed('summit', 'verify')).puzzle;

function finish(puzzle: SummitPuzzle, records: ReturnType<typeof craftBattle>): SummitPlayState {
  let state = summitGameModule.applyMove(summitGameModule.init(puzzle), { type: 'start' }).state;
  for (const record of records) {
    state = summitGameModule.applyMove(state, { type: 'turn', record }).state;
  }
  return state;
}

const win = (puzzle = official) =>
  finish(
    puzzle,
    craftBattle({
      turn: 9,
      outcome: 'won',
      rFainted: [0, 1, 2, 3, 4, 5],
      pFainted: [0, 1],
      pHp: 0.5,
    }),
  );

function submission(state: SummitPlayState): BattleSubmission {
  const payload = battlePayload(state)!;
  return payload;
}

const verify = (
  sub: BattleSubmission,
  extra: Partial<Parameters<typeof verifyBattleSubmission>[0]> = {},
) =>
  verifyBattleSubmission({
    gameId: 'summit',
    mode: 'daily',
    date: DATE,
    submission: sub,
    ...extra,
  });

describe('verifyBattleSubmission', () => {
  it('accepts a daily win on the official puzzle and recomputes the score', () => {
    const state = win();
    const result = verify(submission(state));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.battle.score).toBe(battleScore(resultFromState(state)!).score);
    expect(result.battle.teamSetIds).toEqual(official.teamSetIds);
    expect(result.battle.leadSetId).toBe(official.teamSetIds[0]);
    expect(result.battle.challengeVersion).toBe(official.contentVersion);
  });

  it('accepts a forfeit (a loss) with the KOs it had', () => {
    let state = finish(official, [
      craftRecord({ turn: 1 }),
      craftRecord({ turn: 2, rFainted: [0] }),
    ]);
    state = summitGameModule.applyMove(state, { type: 'forfeit' }).state;
    const result = verify(submission(state));
    expect(result).toMatchObject({
      ok: true,
      battle: { outcome: 'lost', forfeited: true, score: 40 },
    });
  });

  it('rejects a puzzle that is not the day’s official one', () => {
    const result = verify(submission(win(practice)));
    expect(result).toEqual({ ok: false, error: "puzzle is not that day's official puzzle" });
    // The same battle is fine as practice.
    expect(verify(submission(win(practice)), { mode: 'practice', date: null }).ok).toBe(true);
  });

  it('uses a staff override when there is one', () => {
    const encoded = encodeSummit(practice);
    expect(verify(submission(win(practice)), { officialEncoded: encoded }).ok).toBe(true);
    expect(verify(submission(win()), { officialEncoded: encoded }).ok).toBe(false);
  });

  it('never trusts result fields that disagree with the journal or the bounds', () => {
    const good = submission(win());
    expect(verify({ ...good, outcome: 'lost' })).toMatchObject({
      ok: false,
      error: 'outcome does not match the journal',
    });
    expect(verify({ ...good, redKos: 5 })).toMatchObject({ ok: false });
    expect(verify({ ...good, left: 6, hpPermille: 1000 })).toMatchObject({ ok: true });
    expect(verify({ ...good, hpPermille: 1001 })).toMatchObject({ ok: false });
    expect(verify({ ...good, turns: 40 })).toMatchObject({
      ok: false,
      error: expect.stringContaining('journal length'),
    });
    expect(verify({ ...good, engineVersion: 'other' })).toMatchObject({
      ok: false,
      error: 'engine version mismatch',
    });
    expect(verify({ ...good, journal: { v: 2 } })).toMatchObject({
      ok: false,
      error: expect.stringContaining('journal'),
    });
  });

  it('ranks every win above every loss', () => {
    const loss = finish(
      official,
      craftBattle({
        turn: 30,
        outcome: 'lost',
        rFainted: [0, 1, 2, 3, 4],
        pFainted: [0, 1, 2, 3, 4, 5],
      }),
    );
    const lossScore = verify(submission(loss));
    const winScore = verify(submission(win()));
    expect(lossScore.ok && winScore.ok).toBe(true);
    if (lossScore.ok && winScore.ok)
      expect(winScore.battle.score).toBeGreaterThan(lossScore.battle.score);
  });
});
