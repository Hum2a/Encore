import type { AnyGameModule } from '@encore/engine-core';
import { FLAGSHIP_CHALLENGE_ID, summitChallengeIds } from '@encore/game-summit/challenges';

export type Generator = Pick<AnyGameModule, 'generate'>;

/**
 * Summit generators for the generate worker, one per challenge in the
 * generated manifest (so a new challenge needs no worker change). Loaded on
 * first use so other games' workers never download Summit content; the
 * simulator lives in its own worker.
 */
export const SUMMIT_GENERATORS: Record<string, () => Promise<Generator>> = Object.fromEntries(
  summitChallengeIds().map((id) => [
    id,
    // Keep `import().then(({ name }) => ...)` inline so Rollup drops unused exports.
    () =>
      import('@encore/game-summit').then(
        ({ createSummitModule, summitGameModule }) =>
          (id === FLAGSHIP_CHALLENGE_ID
            ? summitGameModule
            : createSummitModule(id)) as unknown as Generator,
      ),
  ]),
);
