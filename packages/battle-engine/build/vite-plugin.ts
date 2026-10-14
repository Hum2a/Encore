import type { Plugin as VitePlugin } from 'vite';
import type { Plugin as EsbuildPlugin } from 'esbuild';
import { simulatorStub } from './stub-data.js';
export function summitEngineStub(): VitePlugin {
  return {
    name: 'summit-engine-stub',
    enforce: 'pre',
    load(id) {
      return simulatorStub(id);
    },
  };
}
export function summitEngineEsbuildStub(): EsbuildPlugin {
  return {
    name: 'summit-engine-stub',
    setup(build) {
      build.onLoad(
        { filter: /[\\/]@pkmn[\\/]sim[\\/]build[\\/]esm[\\/]data[\\/].*\.mjs$/ },
        (args) => {
          const contents = simulatorStub(args.path);
          return contents === undefined ? undefined : { contents, loader: 'js' };
        },
      );
    },
  };
}
