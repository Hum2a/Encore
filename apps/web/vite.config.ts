import { resolve } from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { summitEngineStub } from '../../packages/battle-engine/build/vite-plugin.js';

/**
 * Summit's lazy chunks get stable names so `size` can budget them separately:
 * `summit-content-*` for the package, `summit-ui-*` for shared web modules.
 * Naming (not manualChunks) keeps tree-shaking intact.
 */
function chunkName(chunk: { moduleIds: readonly string[] }): string {
  if (chunk.moduleIds.some((id) => /[/\\]game-summit[/\\](dist|src)[/\\]/.test(id))) {
    return 'assets/summit-content-[hash].js';
  }
  if (chunk.moduleIds.some((id) => /[/\\]src[/\\]games[/\\]summit[/\\]/.test(id))) {
    return 'assets/summit-ui-[hash].js';
  }
  return 'assets/[name]-[hash].js';
}

/** Summit's stylesheet (every rule is scoped under `.summit-*`) joins the Summit budget too. */
function assetName(asset: { names?: readonly string[]; source?: string | Uint8Array }): string {
  const css = asset.names?.some((name) => name.endsWith('.css'));
  if (css && typeof asset.source === 'string' && asset.source.includes('.summit-root')) {
    return 'assets/summit-ui-[hash][extname]';
  }
  return 'assets/[name]-[hash][extname]';
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Simulator State.toRef encodes constructor.name; replay/forecast copies need stable names.
  esbuild: { keepNames: true },
  worker: {
    format: 'es',
    plugins: () => [summitEngineStub()],
    rollupOptions: {
      output: {
        entryFileNames: (chunk) =>
          /\/battle-engine\/src\/worker\.[tj]s$/.test(
            (chunk.facadeModuleId ?? '').replace(/\\/g, '/'),
          )
            ? 'assets/battle-engine-[hash].js'
            : 'assets/[name]-[hash].js',
        chunkFileNames: chunkName,
      },
    },
  },
  build: {
    rollupOptions: {
      output: {
        chunkFileNames: chunkName,
        assetFileNames: assetName,
      },
    },
  },
  resolve: {
    alias: {
      '@encore/battle-engine/worker': resolve(
        __dirname,
        '../../packages/battle-engine/src/worker.ts',
      ),
      '@encore/battle-engine': resolve(__dirname, '../../packages/battle-engine/src/index.ts'),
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
