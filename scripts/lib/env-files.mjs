import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { fromRoot } from './paths.mjs';

/** @typedef {'local' | 'staging' | 'production'} EncoreEnv */

export const ENCORE_ENVS = /** @type {const} */ (['local', 'staging', 'production']);

/**
 * @param {string | undefined} name
 * @returns {EncoreEnv}
 */
export function normalizeEnvName(name) {
  if (!name || name === 'local' || name === 'development' || name === 'dev') return 'local';
  if (name === 'prod' || name === 'production') return 'production';
  if (name === 'staging') return 'staging';
  throw new Error(`Unknown env "${name}". Use: local | staging | production`);
}

/**
 * @param {'env' | 'dev.vars'} kind
 * @param {EncoreEnv | string} env
 */
export function envFileBasename(kind, env) {
  const n = normalizeEnvName(typeof env === 'string' ? env : env);
  if (n === 'local') return kind === 'env' ? '.env' : '.dev.vars';
  return kind === 'env' ? `.env.${n}` : `.dev.vars.${n}`;
}

/**
 * Canonical paths live at repo root (next to *.example files).
 * @param {'env' | 'dev.vars'} kind
 * @param {EncoreEnv | string} env
 */
export function envFilePath(kind, env) {
  return fromRoot(envFileBasename(kind, env));
}

/**
 * Wrangler reads `.dev.vars*` next to apps/api/wrangler.toml.
 * @param {EncoreEnv | string} env
 */
export function wranglerDevVarsPath(env) {
  return fromRoot('apps/api', envFileBasename('dev.vars', env));
}

/**
 * @param {'env' | 'dev.vars'} kind
 * @param {EncoreEnv | string} env
 */
export function exampleFilePath(kind, env) {
  const n = normalizeEnvName(typeof env === 'string' ? env : env);
  if (n === 'local') {
    return fromRoot(kind === 'env' ? '.env.example' : '.dev.vars.example');
  }
  return fromRoot(kind === 'env' ? `.env.${n}.example` : `.dev.vars.${n}.example`);
}

/**
 * Copy root `.dev.vars*` → `apps/api/.dev.vars*` so `wrangler dev/deploy` sees them.
 * @param {EncoreEnv | string} [env]  omit to mirror all envs
 */
export function mirrorDevVarsToApi(env) {
  const envs = env ? [normalizeEnvName(typeof env === 'string' ? env : env)] : [...ENCORE_ENVS];
  const mirrored = [];
  for (const e of envs) {
    const src = envFilePath('dev.vars', e);
    const dest = wranglerDevVarsPath(e);
    if (!existsSync(src)) continue;
    mkdirSync(dirname(dest), { recursive: true });
    copyFileSync(src, dest);
    mirrored.push(e);
  }
  return mirrored;
}

/**
 * Resolve a .dev.vars path for secrets sync / tooling (root first, then apps/api).
 * @param {EncoreEnv | string} env
 */
export function resolveDevVarsPath(env) {
  const n = normalizeEnvName(typeof env === 'string' ? env : env);
  const primary = envFilePath('dev.vars', n);
  if (existsSync(primary)) return primary;

  const apiFallback = wranglerDevVarsPath(n);
  if (existsSync(apiFallback)) return apiFallback;

  return null;
}

/**
 * Resolve .env path (root).
 * @param {EncoreEnv | string} env
 */
export function resolveDotEnvPath(env) {
  const n = normalizeEnvName(typeof env === 'string' ? env : env);
  const primary = envFilePath('env', n);
  if (existsSync(primary)) return primary;
  if (n !== 'local' && existsSync(fromRoot('.env'))) return fromRoot('.env');
  return null;
}
