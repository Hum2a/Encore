import type { MessageEvent } from '@encore/game-summit';
import type { BattleSfx } from '../../lib/game-sfx.js';

/**
 * Sound and haptic cues for battle messages (S11). Read from the protocol
 * line of the message being shown, so feedback stays in step with the text.
 * The player is always `p1`.
 */
export function battleCue(
  event: Pick<MessageEvent, 'kind' | 'line' | 'snapshotDelta'>,
): BattleSfx | null {
  const [, tag = '', who = ''] = event.line.split('|');
  const ours = who.startsWith('p1');
  switch (tag) {
    case 'move':
      return 'move';
    case '-crit':
      return 'crit';
    case '-supereffective':
      return 'super';
    case '-miss':
      return 'miss';
    case 'faint':
      return ours ? 'faint' : 'ko';
    case 'switch':
    case 'drag':
      return 'switch';
    case 'win':
    case 'tie':
      return event.snapshotDelta?.outcome === 'won' ? 'win' : 'loss';
    default:
      return event.kind === 'end'
        ? event.snapshotDelta?.outcome === 'won'
          ? 'win'
          : 'loss'
        : null;
  }
}

/** Vibration patterns (ms); only the moments worth feeling. */
export const CUE_HAPTICS: Readonly<Partial<Record<BattleSfx, number | number[]>>> = {
  crit: 35,
  super: 25,
  faint: [40, 60, 40],
  ko: 30,
  win: [30, 50, 30, 50, 60],
};
