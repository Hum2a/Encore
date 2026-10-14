import { describe, expect, it } from 'vitest';
import { craftBattle } from './__fixtures__/records.js';
import { decodeReplayLink, encodeReplayLink, MAX_REPLAY_TOKEN_LENGTH } from './replay-link.js';
import { summitGameModule } from './summit-module.js';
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
});
