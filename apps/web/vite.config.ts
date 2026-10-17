import { resolve } from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { summitEngineStub } from '../../packages/battle-engine/build/vite-plugin.js';
import { packTrainerSnapshot } from '../../packages/game-summit/src/registry/snapshot-transport.js';
import type { FrozenPool, FrozenTrainer } from '../../packages/game-summit/src/registry/schemas.js';

/** Compact shared JSON after the page and worker assets have been deduplicated. */
function compactSummitContent(): Plugin {
  const body = (source: string | Uint8Array) =>
    typeof source === 'string' ? source : new TextDecoder().decode(source);
  return {
    name: 'summit-compact-content',
    generateBundle(_options, bundle) {
      const pools: Array<{ file: string; value: FrozenPool }> = [];
      for (const asset of Object.values(bundle)) {
        if (
          asset.type === 'asset' &&
          /^assets\/summit-data-v3-pool-.*\.json$/.test(asset.fileName)
        ) {
          pools.push({
            file: asset.fileName.split('/').pop()!,
            value: JSON.parse(body(asset.source)) as FrozenPool,
          });
        }
      }
      for (const asset of Object.values(bundle)) {
        if (asset.type === 'asset' && /^assets\/summit-data-.*\.json$/.test(asset.fileName)) {
          const pack = (value: unknown): unknown => {
            if (
              !value ||
              typeof value !== 'object' ||
              !('kind' in value) ||
              value.kind !== 'trainer'
            )
              return value;
            const trainer = value as FrozenTrainer;
            for (const pool of pools) {
              if (pool.value.ruleset !== trainer.ruleset) continue;
              const packed = packTrainerSnapshot(trainer, pool.value, pool.file);
              if (packed !== trainer) {
                return packed;
              }
            }
            return value;
          };
          const source = JSON.parse(body(asset.source)) as Record<string, { kind?: string }>;
          const value = asset.fileName.includes('transport-trainers-')
            ? Object.fromEntries(
                Object.entries(source).map(([key, trainer]) => [key, pack(trainer)]),
              )
            : pack(source);
          asset.source = JSON.stringify(value);
        }
      }
    },
  };
}

/**
 * Summit's lazy chunks get stable names so `size` can budget them separately:
 * `summit-content-*` for the package, `summit-ui-*` for shared web modules.
 * Naming (not manualChunks) keeps tree-shaking intact.
 */
function chunkName(chunk: { moduleIds: readonly string[] }): string {
  if (chunk.moduleIds.some((id) => /admin-legality/.test(id))) {
    return 'assets/summit-admin-legality-[hash].js';
  }
  // The v2 set builder's legality data loads on demand under its own budget.
  if (chunk.moduleIds.some((id) => /legality-gen3\.json|[/\\]set-builder\.tsx/.test(id))) {
    return 'assets/summit-legality-[hash].js';
  }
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
  if (asset.names?.some((name) => /^(pool|trainer|location|text|transport)-.*\.json$/.test(name))) {
    return 'assets/summit-data-v3-[name]-[hash][extname]';
  }
  const css = asset.names?.some((name) => name.endsWith('.css'));
  if (css && typeof asset.source === 'string' && asset.source.includes('.summit-root')) {
    return 'assets/summit-ui-[hash][extname]';
  }
  return 'assets/[name]-[hash][extname]';
}

export default defineConfig({
  plugins: [react(), tailwindcss(), compactSummitContent()],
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
        assetFileNames: assetName,
      },
    },
  },
  build: {
    // Even small snapshots stay lazy, and identical files deduplicate across workers/pages.
    assetsInlineLimit: (file) =>
      /[/\\]game-summit[/\\].*[/\\]generated[/\\](pool|trainer|location|text|transport)-.*\.json$/.test(
        file,
      )
        ? false
        : undefined,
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
