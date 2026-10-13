import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@encore/shared': resolve(__dirname, '../../packages/shared/src/index.ts'),
      '@encore/engine-core': resolve(__dirname, '../../packages/engine-core/src/index.ts'),
      '@encore/ui-kit': resolve(__dirname, '../../packages/ui-kit/src/index.ts'),
      '@encore/ui-kit/tokens.css': resolve(
        __dirname,
        '../../packages/ui-kit/src/tokens/tokens.css',
      ),
    },
  },
  test: {
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    environment: 'jsdom',
  },
});
