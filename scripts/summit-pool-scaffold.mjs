#!/usr/bin/env node
/**
 * Print authoring gaps for a Summit pool draft .txt (no freeze).
 *
 *   npm run summit:pool-scaffold -- path/to/draft.txt
 */
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { reportPoolDraftGaps } from '@encore/game-summit/pool-draft';

const file = process.argv[2];
if (!file) {
  console.error('Usage: npm run summit:pool-scaffold -- <pool-draft.txt>');
  process.exit(2);
}

const source = await readFile(resolve(file), 'utf8');
const gaps = reportPoolDraftGaps(source);

console.log(
  `Pool ${gaps.poolId} draft v${gaps.draftVersion} (${gaps.ruleset}, ${gaps.setCount} sets)`,
);
console.log(`Frozen: ${gaps.frozenVersion == null ? 'none' : `v${gaps.frozenVersion}`}`);
console.log(`Added: ${gaps.addedSetIds.join(', ') || '(none)'}`);
console.log(`Removed: ${gaps.removedSetIds.join(', ') || '(none)'}`);
console.log(`Missing species text: ${gaps.missingText.species.join(', ') || '(none)'}`);
console.log(`Missing ability text: ${gaps.missingText.abilities.join(', ') || '(none)'}`);
console.log(`Missing item text: ${gaps.missingText.items.join(', ') || '(none)'}`);
console.log(`Missing move text: ${gaps.missingText.moves.join(', ') || '(none)'}`);
console.log(`Missing sprites: ${gaps.missingSprites.join(', ') || '(none)'}`);
console.log(`Coverage missing: ${gaps.coverageMissing.join(', ') || '(none)'}`);
console.log(`Coverage pending: ${gaps.coveragePending.join(', ') || '(none)'}`);
if (gaps.errors.length) {
  for (const error of gaps.errors) console.error(`error: ${error}`);
  process.exit(1);
}
