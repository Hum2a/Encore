import { writeFile } from 'node:fs/promises';
import { ANSWER_POOL, atlasGameModule } from '@encore/game-atlas';
import { practiceSeed } from '@encore/engine-core';

const puzzles = [];
for (let index = 0; index < ANSWER_POOL.length; index++) {
  const token = `atlas-cat-v1-medium-${String(index).padStart(4, '0')}`;
  const { puzzle } = atlasGameModule.generate({
    seed: practiceSeed('atlas', token),
    difficulty: 'medium',
  });
  puzzles.push({
    id: puzzles.length + 1,
    token,
    difficulty: 'medium',
    seed: token,
    generatorVersion: 1,
    encoded: atlasGameModule.encode(puzzle),
  });
}

const counts = { medium: puzzles.length, total: puzzles.length };
await writeFile(
  'apps/web/public/catalogues/atlas-v1.json',
  `${JSON.stringify({ version: 'atlas-v1', gameId: 'atlas', counts, puzzles }, null, 2)}\n`,
);
console.log(`Atlas catalogue: ${puzzles.length} countries`);
