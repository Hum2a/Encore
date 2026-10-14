import { makeRng, type Rng } from '@encore/engine-core';
import type { ShowdownSeed } from './types.js';
export function showdownSeedFrom(rng: Rng): ShowdownSeed {
  return [rng.int(0, 65535), rng.int(0, 65535), rng.int(0, 65535), rng.int(0, 65535)];
}
export function aiSeedFrom(rng: Rng): string {
  return showdownSeedFrom(rng).join(':');
}
export function battleSeeds(seed: string): { battle: ShowdownSeed; ai: string } {
  const rng = makeRng(seed);
  // Fork in a pinned order; callers use a separate team fork before these.
  return { battle: showdownSeedFrom(rng.fork('battle')), ai: aiSeedFrom(rng.fork('ai')) };
}
