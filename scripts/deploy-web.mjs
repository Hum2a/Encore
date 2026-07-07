#!/usr/bin/env node
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fromRoot } from './lib/paths.mjs';

const env = process.argv[2] ?? 'staging';
const project = env === 'prod' ? 'encore-web' : 'encore-web-staging';
const branch = env === 'prod' ? 'main' : 'staging';

const version = JSON.parse(readFileSync(fromRoot('package.json'), 'utf8')).version;

console.log(`deploy:web:${env} — building…`);
execSync('npm run build -w @encore/web', { stdio: 'inherit', cwd: fromRoot() });

console.log(`deploy:web:${env} — deploying to ${project}…`);
execSync(`npx wrangler pages deploy apps/web/dist --project-name ${project} --branch ${branch}`, {
  stdio: 'inherit',
  cwd: fromRoot(),
});

console.log(`\ndeploy:web:${env} — done (v${version}).\n`);
