#!/usr/bin/env node
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fromRoot } from './lib/paths.mjs';

const checkOnly = process.argv.includes('--check');

function readVersion() {
  const shared = JSON.parse(readFileSync(fromRoot('packages/shared/package.json'), 'utf8'));
  return shared.version;
}

function updateFile(path, transform) {
  if (!existsSync(path)) return null;
  const before = readFileSync(path, 'utf8');
  const after = transform(before);
  if (before === after) return null;
  if (!checkOnly) writeFileSync(path, after, 'utf8');
  return path;
}

const version = readVersion();
const changes = [];

// Root package.json
const rootPkgPath = fromRoot('package.json');
const rootPkg = JSON.parse(readFileSync(rootPkgPath, 'utf8'));
if (rootPkg.version !== version) {
  if (!checkOnly) {
    rootPkg.version = version;
    writeFileSync(rootPkgPath, `${JSON.stringify(rootPkg, null, 2)}\n`, 'utf8');
  }
  changes.push(rootPkgPath);
}

// packages/shared VERSION constant
const sharedPath = fromRoot('packages/shared/src/index.ts');
const r = updateFile(sharedPath, (c) =>
  c.replace(/export const VERSION = '[^']*';/, `export const VERSION = '${version}';`),
);
if (r) changes.push(r);

// wrangler.toml VERSION vars (unified Worker lives in apps/api)
{
  const p = fromRoot('apps/api/wrangler.toml');
  const u = updateFile(p, (c) => c.replace(/VERSION = "[^"]*"/g, `VERSION = "${version}"`));
  if (u) changes.push(u);
}

// README version badge
const readmePath = fromRoot('README.md');
if (existsSync(readmePath)) {
  const u = updateFile(readmePath, (c) => {
    if (c.includes('![version]')) {
      return c.replace(
        /!\[version\]\(https:\/\/img\.shields\.io\/badge\/version-[^)]+\)/,
        `![version](https://img.shields.io/badge/version-${version}-blue)`,
      );
    }
    return c;
  });
  if (u) changes.push(u);
}

// docs/index.md version badge
const docsIndexPath = fromRoot('docs/index.md');
if (existsSync(docsIndexPath)) {
  const u = updateFile(docsIndexPath, (c) =>
    c.replace(
      /!\[version\]\(https:\/\/img\.shields\.io\/badge\/version-[^)]+\)/,
      `![version](https://img.shields.io/badge/version-${version}-blue)`,
    ),
  );
  if (u) changes.push(u);
}

// Root CHANGELOG from @encore/shared for release:board
const sharedChangelog = fromRoot('packages/shared/CHANGELOG.md');
const rootChangelog = fromRoot('CHANGELOG.md');
if (existsSync(sharedChangelog)) {
  const sharedContent = readFileSync(sharedChangelog, 'utf8').replace(/\r\n/g, '\n');
  const rootContent = existsSync(rootChangelog)
    ? readFileSync(rootChangelog, 'utf8').replace(/\r\n/g, '\n')
    : '';
  const normalized = `# encore\n\n${sharedContent.replace(/^# @encore\/shared\n+/, '')}`;
  if (rootContent !== normalized) {
    if (!checkOnly) writeFileSync(rootChangelog, normalized, 'utf8');
    changes.push(rootChangelog);
  }
}

if (checkOnly) {
  if (changes.length > 0) {
    console.error('version:sync — drift detected. Run `npm run version:sync` and commit:');
    for (const f of changes) console.error(`  ${f.replace(fromRoot(), '.')}`);
    process.exit(1);
  }
  console.log(`version:sync — version ${version} consistent everywhere.`);
} else if (changes.length === 0) {
  console.log(`version:sync — version ${version} already consistent.`);
} else {
  console.log(`version:sync — updated ${changes.length} file(s) to ${version}:`);
  for (const f of changes) console.log(`  ${f.replace(fromRoot(), '.')}`);
}
