#!/usr/bin/env node
/**
 * Scaffold a changeset covering all fixed launch packages.
 * Usage: node scripts/release-patch.mjs [--minor|--major]
 */
import { writeFileSync } from 'node:fs';
import { fromRoot } from './lib/paths.mjs';

const bump = process.argv.includes('--major')
  ? 'major'
  : process.argv.includes('--minor')
    ? 'minor'
    : 'patch';

const packages = [
  '@encore/shared',
  '@encore/engine-core',
  '@encore/ui-kit',
  '@encore/db',
  '@encore/analytics',
  '@encore/game-stitch',
  '@encore/game-weave',
  '@encore/game-quilt',
  '@encore/web',
  '@encore/api',
  '@encore/pool-generator',
];

const name = `${bump}-${Date.now()}.md`;
const frontmatter = packages.map((p) => `'${p}': ${bump}`).join('\n');
const body = `---
${frontmatter}
---

Describe the ${bump} here.
`;

writeFileSync(fromRoot(`.changeset/${name}`), body, 'utf8');
console.log(`release:${bump} — created .changeset/${name}`);
console.log('  1. Edit the changeset summary');
console.log('  2. npm run version   OR   npm run release:cut');
console.log('  3. npm run release (tag) when ready\n');
