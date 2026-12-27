#!/usr/bin/env node
import { execSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { fromRoot } from './lib/paths.mjs';

const env = process.argv[2] ?? 'staging';
const flags = new Set(process.argv.slice(3).filter((a) => a.startsWith('-')));
const syncSecrets = flags.has('--secrets') || flags.has('--with-secrets');
const valid = ['preview', 'staging', 'production'];
if (!valid.includes(env)) {
  console.error(`deploy — unknown env "${env}". Use: preview | staging | production`);
  console.error('         optional: --secrets  (run secrets:sync for that env first)');
  process.exit(1);
}

const version = JSON.parse(readFileSync(fromRoot('package.json'), 'utf8')).version;

const urls = {
  preview: {
    web: 'https://encore-preview.<subdomain>.workers.dev',
    note: 'unified Worker preview — no custom domain',
  },
  staging: {
    web: 'https://staging.encore.casa',
    note: 'Cloudflare Access recommended (docs/staging-access.md); workers.dev disabled',
  },
  production: {
    web: 'https://encore.casa',
    workersDev: 'https://encore-production.humzab1711.workers.dev',
    note: 'unified Worker (SPA + /v1 API)',
  },
};

function buildWebSameOrigin() {
  console.log('deploy — building web (same-origin /v1)…');
  execSync('npm run build -w @encore/web', {
    stdio: 'inherit',
    cwd: fromRoot(),
    env: { ...process.env, VITE_API_URL: '' },
  });
  if (!existsSync(fromRoot('apps/web/dist/index.html'))) {
    throw new Error('apps/web/dist missing after build — aborting deploy');
  }
}

function deployWorker(wranglerEnv) {
  console.log(`deploy — deploying unified Worker (--env ${wranglerEnv})…`);
  execSync(`npm run deploy -w @encore/api -- --env ${wranglerEnv}`, {
    stdio: 'inherit',
    cwd: fromRoot(),
  });
}

const wranglerEnv = env === 'production' ? 'production' : env === 'preview' ? 'preview' : 'staging';

if (syncSecrets && env !== 'preview') {
  console.log(`deploy:${env} — secrets:sync…`);
  execSync(`node scripts/secrets-sync.mjs ${wranglerEnv}`, {
    stdio: 'inherit',
    cwd: fromRoot(),
  });
}

if (env !== 'preview') {
  console.log(`deploy:${env} — migrate…`);
  try {
    execSync(`npm run db:migrate:${wranglerEnv === 'production' ? 'prod' : 'staging'}`, {
      stdio: 'inherit',
      cwd: fromRoot(),
    });
  } catch {
    console.warn('deploy — migrate step failed or skipped (continue if DB not configured)');
  }
}

buildWebSameOrigin();
if (env === 'production') {
  // SUMMIT_SERVER_VERIFY is on in production (issue #29): build the separate
  // verify engine module the Worker loads via find_additional_modules.
  console.log('deploy — building Summit verify engine (production)…');
  execSync('npm run summit:verify:engine', { stdio: 'inherit', cwd: fromRoot() });
}
deployWorker(wranglerEnv);

const u = urls[env];
console.log(`\ndeploy:${env} — done (v${version})`);
console.log(`  site: ${u.web}`);
if (u.workersDev) console.log(`  workers.dev: ${u.workersDev}`);
console.log(`  api:  ${env === 'preview' ? `${u.web}/v1/healthz` : `${u.web}/v1/healthz`}`);
console.log(`  (${u.note})\n`);
