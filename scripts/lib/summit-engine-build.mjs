import { build } from 'esbuild';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
export const summitRoot = resolve(fileURLToPath(new URL('../../', import.meta.url)));
export async function importSource(relativePath) {
  const output = await build({
    entryPoints: [resolve(summitRoot, relativePath)],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
  });
  return import(
    `data:text/javascript;base64,${Buffer.from(output.outputFiles[0].contents).toString('base64')}`
  );
}
export async function engineBundle({ stripped = true, calculator = false } = {}) {
  const { summitEngineEsbuildStub } = await importSource(
    'packages/battle-engine/build/vite-plugin.ts',
  );
  const plugins = stripped ? [summitEngineEsbuildStub()] : [];
  if (calculator)
    plugins.push({
      name: 'damage-spike',
      setup(build) {
        build.onLoad({ filter: /[\\/]src[\\/]ai[\\/]damage\.ts$/ }, () => ({
          contents: `export { calcDamage as simDamage } from ${JSON.stringify(resolve(summitRoot, 'packages/battle-engine/build/calc-damage.ts'))};`,
          loader: 'ts',
        }));
      },
    });
  const result = await build({
    entryPoints: [resolve(summitRoot, 'packages/battle-engine/src/worker.ts')],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'browser',
    minify: true,
    keepNames: true,
    plugins,
  });
  return result.outputFiles[0].contents;
}
