import { resolve } from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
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
  server: {
    port: 5173,
    proxy: {
      // Wrangler binds 127.0.0.1 only; `localhost` often resolves to ::1 on Windows → ECONNREFUSED.
      '/api/auth': {
        target: 'http://127.0.0.1:8787',
        changeOrigin: true,
      },
      '/v1': {
        target: 'http://127.0.0.1:8787',
        changeOrigin: true,
      },
    },
  },
  preview: {
    port: 5173,
  },
  optimizeDeps: {
    exclude: ['vitest'],
  },
});
