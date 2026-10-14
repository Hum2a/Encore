import type { AiProfile } from './registry.js';
export const randomAi: AiProfile = ({ needSwitch, switches, moves, rng }) => {
  if (needSwitch) return { type: 'switch', idx: rng.pick(switches).idx };
  return { type: 'move', idx: rng.pick(moves).idx };
};
