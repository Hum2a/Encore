import { writeFile } from 'node:fs/promises';
import { ANIMALS, kinshipGameModule } from '@encore/game-kinship';
import { practiceSeed } from '@encore/engine-core';

const puzzles = [];
const counts = { easy: 0, medium: 0, hard: 0, total: 0 };
for (const difficulty of ['easy', 'medium', 'hard']) {
  const pool = ANIMALS.filter((animal) => animal.difficulty === difficulty);
  for (let index = 0; index < pool.length; index++) {
    const token = `kinship-cat-v1-${difficulty}-${String(index).padStart(4, '0')}`;
    const { puzzle } = kinshipGameModule.generate({
      seed: practiceSeed('kinship', token),
      difficulty,
    });
    puzzles.push({
      id: puzzles.length + 1,
      token,
      difficulty,
      seed: token,
      generatorVersion: 1,
      encoded: kinshipGameModule.encode(puzzle),
    });
    counts[difficulty]++;
  }
}
counts.total = puzzles.length;
await writeFile(
  'apps/web/public/catalogues/kinship-v1.json',
  `${JSON.stringify({ version: 'kinship-v1', gameId: 'kinship', counts, puzzles }, null, 2)}\n`,
);
console.log(`Kinship catalogue: ${puzzles.length} unique species`);
