import { GENERATOR_VERSION, MIN_DECODE_VERSION, type NeedlePuzzle } from './types.js';

/** N1|Oak,Pine|Trees,Metals,Birds - labels only, never the category id. */
export function encode(puzzle: NeedlePuzzle): string {
  return `N${puzzle.version}|${puzzle.members.join(',')}|${puzzle.choices.join(',')}`;
}

export function decode(encoded: string): NeedlePuzzle {
  const m = /^N(\d+)\|([^|]+)\|([^|]+)$/.exec(encoded.trim());
  if (!m) throw new Error('Invalid Needle puzzle encoding');
  const version = Number(m[1]);
  if (version < MIN_DECODE_VERSION || version > GENERATOR_VERSION + 5) {
    throw new Error(`Unsupported Needle version ${version}`);
  }
  const members = m[2]!.split(',').filter(Boolean);
  const choices = m[3]!.split(',').filter(Boolean);
  if (members.length < 3 || choices.length < 2) throw new Error('Invalid Needle payload');
  return { version, members, choices };
}
