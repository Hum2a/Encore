#!/usr/bin/env node
/**
 * Curated "Summit trials" practice catalogue (Kinship script pattern):
 * apps/web/public/catalogues/summit-v1.json with 100 tokens
 * summit-cat-v1-medium-NNNN. Candidates are walked in order from 0001 and
 * kept when the first generation attempt passes every fair-day check and the
 * six are not already in the catalogue. Entries store the encoded puzzle, so
 * a later challenge version never changes them.
 */
import { writeFile } from 'node:fs/promises';
import { practiceSeed } from '@encore/engine-core';
import { generateSummit, summitContent, summitGameModule } from '@encore/game-summit';

const SIZE = 100;
const puzzles = [];
const seen = new Set();
for (let n = 1; puzzles.length < SIZE; n++) {
  if (n > 9999) throw new Error('Ran out of catalogue tokens');
  const token = `summit-cat-v1-medium-${String(n).padStart(4, '0')}`;
  const generated = generateSummit(summitContent, 'summit', practiceSeed('summit', token));
  const team = [...generated.puzzle.teamSetIds].sort().join(',');
  if (generated.attempt !== 0 || !generated.balance.passed || seen.has(team)) continue;
  seen.add(team);
  puzzles.push({
    id: puzzles.length + 1,
    token,
    difficulty: 'medium',
    seed: token,
    generatorVersion: summitGameModule.generatorVersion,
    encoded: summitGameModule.encode(generated.puzzle),
    balanceScore: generated.balance.score,
  });
}
await writeFile(
  'apps/web/public/catalogues/summit-v1.json',
  `${JSON.stringify(
    {
      version: 'summit-v1',
      gameId: 'summit',
      counts: { medium: puzzles.length, total: puzzles.length },
      puzzles,
    },
    null,
    2,
  )}\n`,
);
console.log(`Summit catalogue: ${puzzles.length} trials (last token ${puzzles.at(-1).token})`);
