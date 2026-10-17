import type { MessageEvent } from '@encore/game-summit';
import type { BattleSfx } from '../../lib/game-sfx.js';

type CueEvent = Pick<MessageEvent, 'kind' | 'line' | 'snapshotDelta'>;

/**
 * Sound and haptic cues for battle messages (S11). Read from the protocol
 * line of the message being shown, so feedback stays in step with the text.
 * The player is always `p1`.
 *
 * One hit cluster plays a single cue. Critical beats super-effective, and
 * either of those beats an ordinary hit. Win and loss are not played here:
 * the result sting plays them once, after the spoken result line.
 */
export function battleCue(event: CueEvent, following: readonly CueEvent[] = []): BattleSfx | null {
  const { tag, who } = protocol(event.line);
  const ahead = tagsUntilBoundary(following);
  switch (tag) {
    case 'move':
      return openingHit(ahead);
    case '-crit':
      return 'crit';
    case '-supereffective':
      return ahead.includes('-crit') ? null : 'super';
    case '-miss':
      return 'miss';
    case 'faint':
      return who.startsWith('p1') ? 'faint' : 'ko';
    case 'switch':
    case 'drag':
      return 'switch';
    default:
      return null;
  }
}

/** A second hit cue in the same cluster is dropped by the feedback hook. */
export function isHitCue(cue: BattleSfx): boolean {
  return cue === 'move' || cue === 'crit' || cue === 'super' || cue === 'miss';
}

function openingHit(ahead: readonly string[]): BattleSfx | null {
  if (ahead.includes('-miss')) return null;
  if (ahead.includes('-crit') || ahead.includes('-supereffective')) return null;
  if (ahead.includes('-damage')) return 'move';
  return null;
}

function protocol(line: string): { tag: string; who: string } {
  const [, tag = '', who = ''] = line.split('|');
  return { tag, who };
}

function tagsUntilBoundary(following: readonly CueEvent[]): string[] {
  const tags: string[] = [];
  for (const event of following) {
    const { tag } = protocol(event.line);
    if (
      tag === 'move' ||
      tag === 'faint' ||
      tag === 'switch' ||
      tag === 'drag' ||
      tag === 'turn' ||
      tag === 'win' ||
      tag === 'tie'
    ) {
      break;
    }
    tags.push(tag);
  }
  return tags;
}

/** Vibration patterns (ms); only the moments worth feeling. */
export const CUE_HAPTICS: Readonly<Partial<Record<BattleSfx, number | number[]>>> = {
  crit: 35,
  super: 25,
  faint: [40, 60, 40],
  ko: 30,
  win: [30, 50, 30, 50, 60],
};
