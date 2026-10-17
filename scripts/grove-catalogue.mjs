import { writeFile } from 'node:fs/promises';
import { PLANTS, groveGameModule } from '@encore/game-grove';
import { practiceSeed } from '@encore/engine-core';

const puzzles = [];
const counts = { easy: 0, medium: 0, hard: 0, total: 0 };
for (const difficulty of ['easy', 'medium', 'hard']) {
  const pool = PLANTS.filter((plant) => plant.difficulty === difficulty);
  for (let index = 0; index < pool.length; index++) {
    const token = `grove-cat-v1-${difficulty}-${String(index).padStart(4, '0')}`;
    const { puzzle } = groveGameModule.generate({
      seed: practiceSeed('grove', token),
      difficulty,
    });
    puzzles.push({
      id: puzzles.length + 1,
      token,
      difficulty,
      seed: token,
      generatorVersion: 1,
      encoded: groveGameModule.encode(puzzle),
    });
    counts[difficulty]++;
  }
}
counts.total = puzzles.length;
await writeFile(
  'apps/web/public/catalogues/grove-v1.json',
  `${JSON.stringify({ version: 'grove-v1', gameId: 'grove', counts, puzzles }, null, 2)}\n`,
);
console.log(`Grove catalogue: ${puzzles.length} unique species`);
