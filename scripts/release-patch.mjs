#!/usr/bin/env node
import { writeFileSync } from 'node:fs';
import { fromRoot } from './lib/paths.mjs';

const name = `patch-${Date.now()}.md`;
const body = `---
'@encore/shared': patch
'@encore/engine-core': patch
'@encore/ui-kit': patch
'@encore/web': patch
'@encore/api': patch
'@encore/pool-generator': patch
---

Describe the patch here.
`;

writeFileSync(fromRoot(`.changeset/${name}`), body, 'utf8');
console.log(`release:patch — created .changeset/${name}`);
console.log('  1. Edit the changeset summary');
console.log('  2. npm run version');
console.log('  3. npm run release\n');
