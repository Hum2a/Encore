#!/usr/bin/env node
/**
 * One-shot: seed staging/production env files from local if they lack secrets.
 * Never overwrites non-empty SESSION_SECRET / DATABASE_URL / RESEND_API_KEY.
 */
import { existsSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { relative } from 'node:path';
import { root } from './lib/paths.mjs';
import { parseEnvKeys, hasEnvValue } from './lib/env-merge.mjs';
import { envFilePath, mirrorDevVarsToApi, wranglerDevVarsPath } from './lib/env-files.mjs';

const SECRETISH = [
  'SESSION_SECRET',
  'BETTER_AUTH_SECRET',
  'DATABASE_URL',
  'RESEND_API_KEY',
  'CRON_SECRET',
];

function loadMap(path) {
  if (!existsSync(path)) return new Map();
  return parseEnvKeys(readFileSync(path, 'utf8'));
}

function serialize(map, header) {
  const lines = [header, ''];
  for (const [k, v] of map) lines.push(`${k}=${v}`);
  return `${lines.join('\n')}\n`;
}

function seedFile(sourcePath, destPath, patches) {
  const src = loadMap(sourcePath);
  if (src.size === 0) {
    console.log(`seed — skip ${relative(root, destPath)} (no source)`);
    return;
  }
  const dest = loadMap(destPath);
  const next = dest.size > 0 ? new Map(dest) : new Map(src);

  if (dest.size === 0) {
    for (const [k, v] of src) next.set(k, v);
  } else {
    for (const k of SECRETISH) {
      if (!hasEnvValue(next, k) && hasEnvValue(src, k)) next.set(k, src.get(k));
    }
    for (const [k, v] of src) {
      if (!next.has(k)) next.set(k, v);
    }
  }
  for (const [k, v] of Object.entries(patches)) next.set(k, v);

  writeFileSync(
    destPath,
    serialize(next, '# Seeded/updated by scripts/seed-env-files.mjs'),
    'utf8',
  );
  console.log(`seed — wrote ${relative(root, destPath)}`);
}

// Prefer root local files; fall back to apps/api copies from earlier layout
const localDev = existsSync(envFilePath('dev.vars', 'local'))
  ? envFilePath('dev.vars', 'local')
  : wranglerDevVarsPath('local');
const localEnv = envFilePath('env', 'local');

if (!existsSync(envFilePath('dev.vars', 'local')) && existsSync(wranglerDevVarsPath('local'))) {
  copyFileSync(wranglerDevVarsPath('local'), envFilePath('dev.vars', 'local'));
  console.log('seed — promoted apps/api/.dev.vars → root .dev.vars');
}

seedFile(localDev, envFilePath('dev.vars', 'staging'), {
  ENVIRONMENT: 'staging',
  WEB_ORIGIN: 'https://staging.encore.casa',
  ENABLE_ACCOUNTS: 'true',
});
seedFile(localDev, envFilePath('dev.vars', 'production'), {
  ENVIRONMENT: 'production',
  WEB_ORIGIN: 'https://encore.casa',
  ENABLE_ACCOUNTS: 'true',
});
seedFile(localEnv, envFilePath('env', 'staging'), {
  NODE_ENV: 'production',
  WEB_ORIGIN: 'https://staging.encore.casa',
  ENABLE_ACCOUNTS: 'true',
});
seedFile(localEnv, envFilePath('env', 'production'), {
  NODE_ENV: 'production',
  WEB_ORIGIN: 'https://encore.casa',
  ENABLE_ACCOUNTS: 'true',
});

const mirrored = mirrorDevVarsToApi();
if (mirrored.length) {
  console.log(`seed — mirrored to apps/api/: ${mirrored.join(', ')}`);
}
console.log('seed — done');
