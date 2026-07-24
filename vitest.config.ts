import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      'packages/shared',
      'packages/analytics',
      'packages/db',
      'packages/engine-core',
      'packages/game-zip',
      'packages/game-wend',
      'packages/game-patches',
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
