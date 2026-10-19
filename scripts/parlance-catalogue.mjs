import { writeFile } from 'node:fs/promises';
import { LANGUAGES, parlanceGameModule } from '@encore/game-parlance';
import { practiceSeed } from '@encore/engine-core';

const puzzles = [];
const counts = { easy: 0, medium: 0, hard: 0, total: 0 };
for (const difficulty of ['easy', 'medium', 'hard']) {
  const pool = LANGUAGES.filter((item) => item.difficulty === difficulty);
  for (let index = 0; index < pool.length; index++) {
    const token = `parlance-cat-v1-${difficulty}-${String(index).padStart(4, '0')}`;
    const { puzzle } = parlanceGameModule.generate({
      seed: practiceSeed('parlance', token),
      difficulty,
    });
    if (puzzle.targetId !== pool[index].id || parlanceGameModule.solve(puzzle, 2).length !== 1)
      throw new Error('Invalid Parlance catalogue');
    puzzles.push({
      id: puzzles.length + 1,
      token,
      difficulty,
      seed: token,
      generatorVersion: 1,
      encoded: parlanceGameModule.encode(puzzle),
    });
    counts[difficulty]++;
  }
}
counts.total = puzzles.length;
await writeFile(
  'apps/web/public/catalogues/parlance-v1.json',
  `${JSON.stringify({ version: 'parlance-v1', gameId: 'parlance', counts, puzzles }, null, 2)}\n`,
);
console.log(`Parlance catalogue: ${puzzles.length} unique languages`);
