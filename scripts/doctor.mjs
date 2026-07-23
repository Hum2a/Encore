#!/usr/bin/env node
import { execSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const nvmrc = readFileSync(join(root, '.nvmrc'), 'utf8').trim();
const nodeMajor = process.versions.node.split('.')[0];
const expectedMajor = nvmrc.split('.')[0];

let ok = true;

function warn(msg) {
  console.warn(`⚠️  ${msg}`);
  ok = false;
}

function info(msg) {
  console.log(`✓ ${msg}`);
}

function parseEnvFile(path) {
  if (!existsSync(path)) return {};
  const out = {};
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const i = t.indexOf('=');
    if (i === -1) continue;
    let v = t.slice(i + 1).trim();
    if (
      (v.startsWith('"') && v.endsWith('"')) ||
      (v.startsWith("'") && v.endsWith("'"))
    ) {
      v = v.slice(1, -1);
    }
    out[t.slice(0, i).trim()] = v;
  }
  return out;
}

if (nodeMajor !== expectedMajor) {
  warn(`Node ${process.versions.node} — .nvmrc expects ${nvmrc}`);
} else {
  info(`Node ${process.versions.node}`);
}

for (const cmd of ['npm --version', 'npx tsc --version']) {
  try {
    const out = execSync(cmd, { encoding: 'utf8' }).trim();
    info(`${cmd.split(' ')[0]} ${out}`);
  } catch {
    warn(`${cmd} failed`);
  }
}

if (!existsSync(join(root, 'node_modules'))) {
  warn('node_modules missing — run npm install');
} else {
  info('node_modules present');
}

const devVars = parseEnvFile(join(root, '.dev.vars'));
const envLocal = parseEnvFile(join(root, '.env'));
const merged = { ...envLocal, ...devVars };
const environment = merged.ENVIRONMENT || 'development';
const accountsOn =
  merged.ENABLE_ACCOUNTS === 'true' || merged.ENABLE_ACCOUNTS === '1';

info(`ENVIRONMENT=${environment} ENABLE_ACCOUNTS=${accountsOn ? 'true' : 'false'}`);

if (environment !== 'development') {
  if (!merged.SESSION_SECRET?.trim()) {
    warn('SESSION_SECRET missing (required outside development)');
  } else {
    info('SESSION_SECRET present');
  }
  if (accountsOn && !merged.BETTER_AUTH_SECRET?.trim() && !merged.SESSION_SECRET?.trim()) {
    warn('BETTER_AUTH_SECRET missing when accounts enabled (non-dev)');
  } else if (accountsOn) {
    info('auth signing secret present (BETTER_AUTH_SECRET or SESSION_SECRET)');
  }
} else if (accountsOn) {
  if (!merged.SESSION_SECRET?.trim() && !merged.BETTER_AUTH_SECRET?.trim()) {
    warn('Accounts on but no SESSION_SECRET / BETTER_AUTH_SECRET in .env / .dev.vars');
  } else {
    info('local auth secrets present');
  }
}

if (accountsOn) {
  if (!merged.RESEND_API_KEY?.trim() && environment !== 'development') {
    warn('RESEND_API_KEY missing while ENABLE_ACCOUNTS=true (non-dev)');
  } else if (merged.RESEND_API_KEY?.trim()) {
    info('RESEND_API_KEY present');
  } else {
    info('RESEND_API_KEY unset (dev console fallback OK)');
  }
  if (environment !== 'development' && !merged.TURNSTILE_SECRET_KEY?.trim()) {
    warn('TURNSTILE_SECRET_KEY missing outside development (auth preflight will fail closed)');
  }
}

console.log(ok ? '\n✅ doctor: healthy\n' : '\n⚠️  doctor: issues found\n');
process.exit(ok ? 0 : 1);
