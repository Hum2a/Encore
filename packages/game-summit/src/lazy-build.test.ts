import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, type Plugin } from 'vite';
import { build as esbuild } from 'esbuild';
import { expect, it } from 'vitest';
import { ARTIFACT_LOADERS, TEXT_LOADERS } from './generated/lazy-index.js';

const poolCount = Object.keys(ARTIFACT_LOADERS).filter((name) => name.startsWith('pool-')).length;

function payloadFile(load: () => unknown): string {
  const match = load.toString().match(/\.\/([\w.-]+\.json)/);
  if (!match) throw new Error(`cannot parse snapshot url from ${load.toString()}`);
  return match[1];
}

const uniquePayloads = new Set([
  ...Object.values(ARTIFACT_LOADERS).map(payloadFile),
  ...Object.values(TEXT_LOADERS).map(payloadFile),
]);

interface Chunk {
  fileName: string;
  isEntry: boolean;
  moduleIds: string[];
  imports: string[];
}

it('uses per-snapshot browser chunks in the page and generate worker with the real Vite config', async () => {
  const web = fileURLToPath(new URL('../../../apps/web/', import.meta.url));
  const root = mkdtempSync(join(web, '.summit-lazy-build-'));
  if (
    dirname(resolve(root)) !== resolve(web) ||
    !basename(root).startsWith('.summit-lazy-build-')
  ) {
    throw new Error('Unsafe test cleanup path');
  }
  const bundles: Chunk[][] = [];
  const snapshots = new Set<string>();
  const capture = (): Plugin => ({
    name: 'summit-test-capture',
    generateBundle(_options, bundle) {
      bundles.push(Object.values(bundle).filter((entry) => entry.type === 'chunk') as Chunk[]);
      for (const entry of Object.values(bundle)) {
        if (entry.type === 'asset' && /summit-data-.*\.json$/.test(entry.fileName)) {
          snapshots.add(entry.fileName);
        }
      }
    },
  });
  try {
    writeFileSync(join(root, 'index.html'), '<script type="module" src="/main.ts"></script>');
    writeFileSync(
      join(root, 'main.ts'),
      `
      import { loadSummitModule } from '@encore/game-summit/lazy';
      globalThis.loadSummit = loadSummitModule;
      globalThis.worker = new Worker(new URL('./generate.worker.ts', import.meta.url), { type: 'module' });
    `,
    );
    writeFileSync(
      join(root, 'generate.worker.ts'),
      `
      import { loadSummitModule } from '@encore/game-summit/lazy';
      self.onmessage = async ({ data }) => self.postMessage((await loadSummitModule(data, false)).id);
    `,
    );
    const result = await build({
      configFile: join(web, 'vite.config.ts'),
      root,
      logLevel: 'silent',
      plugins: [capture()],
      worker: { plugins: () => [capture()] },
      build: { write: false, copyPublicDir: false },
    });
    const contentBundles = bundles.filter((chunks) =>
      chunks.some((c) => c.moduleIds.some((id) => /[/\\]browser-content\.js$/.test(id))),
    );
    expect(contentBundles).toHaveLength(2);
    for (const chunks of contentBundles) {
      const modules = chunks.flatMap((c) => c.moduleIds);
      expect(
        modules.some((id) => /[/\\]content-data\.js$|[/\\]generated[/\\]index\.js$/.test(id)),
      ).toBe(false);
      const byName = new Map(chunks.map((c) => [c.fileName, c]));
      const closure = (start: Chunk) => {
        const seen = new Set<Chunk>();
        const visit = (c: Chunk) => {
          if (seen.has(c)) return;
          seen.add(c);
          for (const name of c.imports) if (byName.has(name)) visit(byName.get(name)!);
        };
        visit(start);
        return [...seen].flatMap((c) => c.moduleIds);
      };
      const entry = chunks.find((c) => c.isEntry)!;
      expect(
        closure(entry).some((id) => /[/\\]generated[/\\](pool|trainer|location|text)-/.test(id)),
      ).toBe(false);
      expect(
        modules.some((id) => /[/\\]generated[/\\](pool|trainer|location|text)-/.test(id)),
      ).toBe(false);
    }
    // Identical JSON filenames deduplicate across the page and generate-worker build.
    expect([...snapshots].filter((name) => name.includes('pool-'))).toHaveLength(poolCount);
    expect(snapshots.size).toBe(uniquePayloads.size);
    if (!('output' in result)) throw new Error('Expected a single Vite build output');
    const assets = result.output.filter(
      (asset) => asset.type === 'asset' && /summit-data-.*\.json$/.test(asset.fileName),
    );
    expect(assets).toHaveLength(uniquePayloads.size);
    let raw = 0;
    for (const asset of assets) {
      if (asset.type !== 'asset') continue;
      const source =
        typeof asset.source === 'string' ? asset.source : new TextDecoder().decode(asset.source);
      expect(source).toBe(JSON.stringify(JSON.parse(source)));
      raw += new TextEncoder().encode(source).length;
    }
    expect(raw).toBeLessThan(3_000_000);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}, 120_000);

it('keeps synchronous frozen content in the API under Wrangler resolution conditions', async () => {
  const result = await esbuild({
    stdin: {
      contents:
        "import { summitContent } from '@encore/game-summit'; export const pools = summitContent.list('pool');",
      resolveDir: fileURLToPath(new URL('../', import.meta.url)),
      loader: 'ts',
    },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'browser',
    conditions: ['workerd', 'worker', 'browser'],
    metafile: true,
  });
  const inputs = Object.keys(result.metafile!.inputs);
  expect(inputs.some((id) => id.endsWith('/content-data.js'))).toBe(true);
  expect(inputs.some((id) => id.endsWith('/browser-content.js'))).toBe(false);
  expect(inputs.filter((id) => /[/\\]pool-.+\.json$/.test(id))).toHaveLength(poolCount);
  expect(inputs.some((id) => id.includes('@pkmn/sim'))).toBe(false);
});
