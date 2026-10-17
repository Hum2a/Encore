import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    pool: 'forks',
    testTimeout: 30_000,
    teardownTimeout: 30_000,
    projects: [
      'packages/shared',
      'packages/analytics',
      'packages/db',
      'packages/engine-core',
      'packages/battle-engine',
      'packages/game-summit',
      'packages/game-stitch',
      'packages/game-weave',
      'packages/game-quilt',
      'packages/game-lattice',
      'packages/game-polar',
      'packages/game-crest',
      'packages/game-rung',
      'packages/game-needle',
      'packages/game-glyph',
      'packages/game-kinship',
      'packages/game-stack',
      'packages/game-grove',
      'packages/game-atlas',
      'packages/ui-kit',
      'tooling/pool-generator',
      'apps/web',
      'apps/api',
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      reportsDirectory: './coverage',
    },
  },
});
