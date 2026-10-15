import { dailySeed } from '@encore/engine-core';
import { describe, expect, it } from 'vitest';
import { craftBattle } from './__fixtures__/records.js';
import {
  decodeReplayLink,
  encodeReplayLink,
  encodeReplayPayload,
  encodeReplayToken,
  MAX_REPLAY_PAYLOAD_LENGTH,
  MAX_REPLAY_TOKEN_LENGTH,
  planReplayShare,
  playStateFromReplayLink,
  REPLAY_JOURNAL_VERSION,
} from './replay-link.js';
import { createSummitModule, summitGameModule } from './summit-module.js';
import type { SummitPlayState } from './types.js';

const { puzzle } = summitGameModule.generate({ seed: 'replay-link', difficulty: 'medium' });

function finished(
  records = craftBattle({ turn: 8, outcome: 'won', rFainted: [0, 1, 2, 3, 4, 5] }),
) {
  let state: SummitPlayState = summitGameModule.applyMove(summitGameModule.init(puzzle), {
    type: 'lead',
    idx: 3,
  }).state;
  state = summitGameModule.applyMove(state, { type: 'start' }).state;
  for (const record of records) {
    state = summitGameModule.applyMove(state, { type: 'turn', record }).state;
  }
  return state;
}

describe('replay links', () => {
  it('round-trips puzzle, lead, actions, final hash and outcome', () => {
    const state = finished();
    const token = encodeReplayLink(state)!;
    expect(token).toMatch(/^R1\.[A-Za-z0-9_-]+\.3[a-dA-F]+\.[0-9a-z]+\.w$/);
    const decoded = decodeReplayLink(token, 'summit');
    expect(decoded).toEqual({
      ok: true,
      link: {
        puzzle,
        lead: 3,
        actions: state.turns.map((t) => t.action),
        finalHash: state.turns.at(-1)!.logHash,
        outcome: 'won',
      },
    });
  });

  it('only encodes finished, non-void battles', () => {
    const started = summitGameModule.applyMove(summitGameModule.init(puzzle), {
      type: 'start',
    }).state;
    expect(encodeReplayLink(started)).toBeNull();
    const voided = summitGameModule.applyMove(started, {
      type: 'void',
      reason: 'replay_rejected',
    }).state;
    expect(encodeReplayLink(voided)).toBeNull();
  });

  it('rejects tampered, foreign or oversized links', () => {
    const token = encodeReplayLink(finished())!;
    const parts = token.split('.');
    expect(decodeReplayLink(token, 'summit-other').ok).toBe(false);
    expect(decodeReplayLink(['R9', ...parts.slice(1)].join('.'), 'summit')).toMatchObject({
      ok: false,
      error: 'unsupported link',
    });
    expect(decodeReplayLink([parts[0], 'xx', ...parts.slice(2)].join('.'), 'summit')).toMatchObject(
      {
        error: 'bad puzzle',
      },
    );
    expect(
      decodeReplayLink([...parts.slice(0, 2), '9a', ...parts.slice(3)].join('.'), 'summit'),
    ).toMatchObject({
      error: 'bad actions',
    });
    expect(decodeReplayLink([...parts.slice(0, 4), 'x'].join('.'), 'summit')).toMatchObject({
      error: 'bad outcome',
    });
    expect(decodeReplayLink('R1.' + 'a'.repeat(MAX_REPLAY_TOKEN_LENGTH), 'summit')).toMatchObject({
      error: 'link too long',
    });
  });

  it('uses a J1 payload when an R1 URL token is not available', () => {
    const state = finished();
    expect(encodeReplayPayload(state)).toBe(encodeReplayToken(state));

    // Gauntlet-shaped state cannot use R1; the paste payload is J1.
    const forced = encodeReplayPayload({
      ...state,
      gauntlet: { battles: 2, foes: 12 },
      cleared: [],
    });
    expect(forced?.startsWith(`${REPLAY_JOURNAL_VERSION}.`)).toBe(true);
    const decoded = decodeReplayLink(forced!, 'summit', undefined, { allowPayload: true });
    expect(decoded.ok).toBe(true);
    if (!decoded.ok) return;
    expect(decoded.link.outcome).toBe('won');
    expect(decoded.link.lead).toBe(3);
    expect(decoded.link.actions).toEqual(state.turns.map((t) => t.action));
    expect(planReplayShare(state)).toMatchObject({ kind: 'link' });
    expect(
      planReplayShare({ ...state, gauntlet: { battles: 2, foes: 12 }, cleared: [] })?.kind,
    ).toBe('stages');
  });
});

describe('gauntlet and long-battle payloads', () => {
  const ID = 'summit-gauntlet';
  const DATE = '2026-12-05';
  const gauntletMod = createSummitModule(ID);
  const { puzzle: gPuzzle } = gauntletMod.generate({
    seed: dailySeed(ID, DATE, 'medium'),
    difficulty: 'medium',
    date: DATE,
  });
  const FOES = [3, 3, 3, 6, 6];
  const all = (n: number) => Array.from({ length: n }, (_, i) => i);

  function start(state = gauntletMod.init(gPuzzle)): SummitPlayState {
    return gauntletMod.applyMove(state, { type: 'start' }).state;
  }

  function winStage(state: SummitPlayState, stage: number): SummitPlayState {
    const records = craftBattle({
      turn: 6 + stage,
      outcome: 'won',
      rFainted: all(FOES[stage]!),
      pFainted: [0, 1, 2, 3].slice(0, stage),
      pHp: 0.5,
      pp: [10, 9, 8, 7],
    });
    let next = state;
    for (const record of records) {
      const result = gauntletMod.applyMove(next, { type: 'turn', record });
      expect(result.valid, result.reason).toBe(true);
      next = result.state;
    }
    return next;
  }

  function finishedGauntlet(): SummitPlayState {
    let state = start();
    for (let stage = 0; stage < 5; stage++) {
      state = winStage(stage === 0 ? state : start(state), stage);
    }
    return state;
  }

  it('does not put gauntlets in R1 URL tokens', () => {
    const mid = winStage(start(), 0);
    expect(mid.cleared?.length).toBe(1);
    expect(encodeReplayLink(mid)).toBeNull();
    expect(encodeReplayToken(mid)).toBeNull();
    expect(encodeReplayPayload(mid)).toBeNull();
  });

  it('encodes a finished gauntlet as a J1 payload and staged battles', () => {
    const state = finishedGauntlet();
    expect(state.phase).toBe('over');
    expect(state.outcome).toBe('won');
    expect(encodeReplayLink(state)).toBeNull();

    const payload = encodeReplayPayload(state);
    expect(payload).toMatch(new RegExp(`^${REPLAY_JOURNAL_VERSION}\\.`));
    const decoded = decodeReplayLink(payload!, ID, undefined, { allowPayload: true });
    expect(decoded.ok).toBe(true);
    if (!decoded.ok) return;
    expect(decoded.link.gauntlet?.battles).toBe(state.gauntlet?.battles);
    expect(decoded.link.cleared?.length).toBe(state.cleared?.length);
    expect(decoded.link.actions.length).toBe(state.turns.length);
    expect(decoded.link.outcome).toBe('won');

    const play = playStateFromReplayLink(decoded.link);
    expect(play.gauntlet?.battles).toBe(state.gauntlet?.battles);
    expect(play.cleared?.length).toBe(state.cleared?.length);

    const plan = planReplayShare(state);
    expect(plan?.kind).toBe('stages');
    if (plan?.kind !== 'stages') return;
    expect(plan.full.kind).toBe('payload');
    expect(plan.stages.length).toBe(state.gauntlet?.battles);
    expect(plan.stages[0]?.label).toBe('Battle 1');
    const first = decodeReplayLink(plan.stages[0]!.share.token, ID, undefined, {
      allowPayload: true,
    });
    expect(first.ok).toBe(true);
    if (first.ok) {
      expect(first.link.cleared ?? []).toEqual([]);
      expect(first.link.gauntlet?.battles).toBe(state.gauntlet?.battles);
    }
  });

  it('rejects oversized paste payloads', () => {
    expect(
      decodeReplayLink('J1.' + 'a'.repeat(MAX_REPLAY_PAYLOAD_LENGTH), 'summit', undefined, {
        allowPayload: true,
      }),
    ).toMatchObject({ error: 'link too long' });
  });
});
