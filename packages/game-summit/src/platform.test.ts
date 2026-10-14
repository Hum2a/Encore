import { practiceSeed } from '@encore/engine-core';
import { describe, expect, it } from 'vitest';
import { craftRecord } from './__fixtures__/records.js';
import { battlePayload, practiceToday, summitProgressScore, switchCount } from './platform.js';
import { summitGameModule } from './summit-module.js';
import type { SummitPlayState } from './types.js';

const daily = summitGameModule.generate({
  seed: 'platform-daily',
  difficulty: 'medium',
  date: '2026-11-01',
}).puzzle;

function play(...moves: Parameters<typeof summitGameModule.applyMove>[1][]): SummitPlayState {
  let state = summitGameModule.init(daily);
  for (const move of moves) {
    const result = summitGameModule.applyMove(state, move);
    expect(result.valid).toBe(true);
    state = result.state;
  }
  return state;
}

describe('practiceToday', () => {
  it('keeps the team and content but rerolls the battle and AI seeds', () => {
    const practice = practiceToday(daily, practiceSeed('summit', '2026-11-01:token-a'));
    expect(practice.teamSetIds).toEqual(daily.teamSetIds);
    expect(practice.contentVersion).toBe(daily.contentVersion);
    expect(practice.battleSeed).not.toEqual(daily.battleSeed);
    expect(practice.aiSeed).not.toEqual(daily.aiSeed);
    expect(summitGameModule.isUnique(practice)).toBe(true);
  });

  it('is deterministic per seed', () => {
    const seed = practiceSeed('summit', '2026-11-01:token-b');
    expect(practiceToday(daily, seed)).toEqual(practiceToday(daily, seed));
    expect(practiceToday(daily, seed).battleSeed).not.toEqual(
      practiceToday(daily, practiceSeed('summit', '2026-11-01:token-c')).battleSeed,
    );
  });
});

describe('summitProgressScore', () => {
  it('ranks finished > started > lead pick, and longer journals higher', () => {
    const lead = play({ type: 'lead', idx: 1 });
    const started = play({ type: 'start' });
    const oneTurn = play(
      { type: 'start' },
      { type: 'turn', record: craftRecord({ turn: 1, logHash: 1 }) },
    );
    const forfeited = play({ type: 'start' }, { type: 'forfeit' });
    const scores = [lead, started, oneTurn, forfeited].map(summitProgressScore);
    expect(scores).toEqual([...scores].sort((a, b) => a - b));
    expect(new Set(scores).size).toBe(4);
  });
});

describe('battlePayload', () => {
  it('is null until the battle is over, and for voids', () => {
    expect(battlePayload(play({ type: 'start' }))).toBeNull();
    expect(battlePayload(play({ type: 'void', reason: 'replay_rejected' }))).toBeNull();
  });

  it('carries the journal, result and pinned versions', () => {
    const state = play(
      { type: 'start' },
      {
        type: 'turn',
        record: craftRecord({ turn: 1, action: { type: 'switch', idx: 3 }, logHash: 9 }),
      },
      { type: 'forfeit' },
    );
    const payload = battlePayload(state)!;
    expect(payload.outcome).toBe('lost');
    expect(payload.forfeited).toBe(true);
    expect(payload.switches).toBe(1);
    expect(switchCount(state)).toBe(1);
    expect(payload.journal.hashes).toEqual([9]);
    expect(payload.engineVersion).toBe(daily.engineVersion);
    expect(payload.contentVersion).toBe(daily.contentVersion);
  });
});
