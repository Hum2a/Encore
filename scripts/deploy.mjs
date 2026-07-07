#!/usr/bin/env node
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fromRoot } from './lib/paths.mjs';

const env = process.argv[2] ?? 'staging';
const valid = ['preview', 'staging', 'production'];
if (!valid.includes(env)) {
  console.error(`deploy — unknown env "${env}". Use: preview | staging | production`);
  process.exit(1);
}

const version = JSON.parse(readFileSync(fromRoot('package.json'), 'utf8')).version;

if (env === 'preview') {
  console.log('deploy:preview — building web…');
  execSync('npm run build -w @encore/web', { stdio: 'inherit', cwd: fromRoot() });
  console.log('deploy:preview — deploying throwaway Pages preview…');
  execSync('npx wrangler pages deploy apps/web/dist --project-name encore-web-preview', {
    stdio: 'inherit',
    cwd: fromRoot(),
  });
  console.log(`\ndeploy:preview — done (v${version}).\n`);
  process.exit(0);
}

const wranglerEnv = env === 'production' ? 'production' : 'staging';

console.log(`deploy:${env} — migrate (stub until Phase 4)…`);
execSync(`npm run db:migrate:${wranglerEnv === 'production' ? 'prod' : 'staging'}`, {
  stdio: 'inherit',
  cwd: fromRoot(),
});

console.log(`deploy:${env} — deploying API…`);
execSync(`npm run deploy -w @encore/api -- --env ${wranglerEnv}`, {
  stdio: 'inherit',
  cwd: fromRoot(),
});

console.log(`deploy:${env} — deploying web…`);
execSync(`npm run deploy:web:${wranglerEnv === 'production' ? 'prod' : 'staging'}`, {
  stdio: 'inherit',
  cwd: fromRoot(),
});

const urls = {
  staging: {
    web: 'https://encore-web-staging.pages.dev',
    api: 'https://encore-api-staging.workers.dev',
  },
  production: {
    web: 'https://encore-web.pages.dev',
    api: 'https://encore-api-production.workers.dev',
  },
};

const u = urls[env] ?? urls.staging;
console.log(`\ndeploy:${env} — done (v${version})`);
console.log(`  web: ${u.web}`);
console.log(`  api: ${u.api}\n`);
