import { expect, it } from 'vitest';
import { build } from 'vite';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
it('builds the lazy worker with the real web Vite configuration and leaves other workers in the main budget', async () => {
  const root = mkdtempSync(join(tmpdir(), 'encore-battle-vite-'));
  // Verify the final absolute cleanup target before doing any work in it.
  if (
    dirname(resolve(root)) !== resolve(tmpdir()) ||
    !basename(root).startsWith('encore-battle-vite-')
  )
    throw new Error('Unsafe test cleanup path');
  try {
    writeFileSync(join(root, 'index.html'), '<script type="module" src="/main.ts"></script>');
    writeFileSync(
      join(root, 'main.ts'),
      "import {createBattleClient} from '@encore/battle-engine'; globalThis.client = createBattleClient; globalThis.other = new Worker(new URL('./other.worker.ts', import.meta.url), {type:'module'});",
    );
    writeFileSync(join(root, 'other.worker.ts'), "self.postMessage('other');");
    const configFile = fileURLToPath(new URL('../../../apps/web/vite.config.ts', import.meta.url));
    await build({
      configFile,
      root,
      logLevel: 'silent',
      build: { outDir: join(root, 'dist'), emptyOutDir: false },
    });
    const assets = join(root, 'dist/assets');
    const files = readdirSync(assets);
    const engine = files.filter((f) => /^battle-engine-.*\.js$/.test(f));
    expect(engine).toHaveLength(1);
    expect(files.some((f) => /^other\.worker-.*\.js$/.test(f))).toBe(true);
    const bytes = readFileSync(join(assets, engine[0]!));
    expect(bytes.length).toBeLessThanOrEqual(2_600_000);
    expect(gzipSync(bytes, { level: 9 }).length).toBeLessThanOrEqual(600_000);
    const main = files
      .filter((f) => /^index-.*\.js$/.test(f))
      .map((f) => readFileSync(join(assets, f), 'utf8'))
      .join('');
    expect(main.length).toBeLessThan(20_000);
    expect(main).toContain(engine[0]);
  } finally {
    // Only remove the uniquely named directory whose absolute path was checked above.
    rmSync(root, { recursive: true, force: true });
  }
}, 120_000);
