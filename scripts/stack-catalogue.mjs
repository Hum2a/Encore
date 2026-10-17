import { writeFile } from 'node:fs/promises';
import { TECHNOLOGIES, stackGameModule } from '@encore/game-stack';
import { practiceSeed } from '@encore/engine-core';

const puzzles = [];
const counts = { easy: 0, medium: 0, hard: 0, total: 0 };
for (const difficulty of ['easy', 'medium', 'hard']) {
  const pool = TECHNOLOGIES.filter((item) => item.difficulty === difficulty);
  for (let index = 0; index < pool.length; index++) {
    const token = `stack-cat-v1-${difficulty}-${String(index).padStart(4, '0')}`;
    const { puzzle } = stackGameModule.generate({ seed: practiceSeed('stack', token), difficulty });
    if (puzzle.targetId !== pool[index].id || stackGameModule.solve(puzzle, 2).length !== 1)
      throw new Error('Invalid Stack catalogue');
    puzzles.push({
      id: puzzles.length + 1,
      token,
      difficulty,
      seed: token,
      generatorVersion: 1,
      encoded: stackGameModule.encode(puzzle),
    });
    counts[difficulty]++;
  }
}
counts.total = puzzles.length;
await writeFile(
  'apps/web/public/catalogues/stack-v1.json',
  `${JSON.stringify({ version: 'stack-v1', gameId: 'stack', counts, puzzles }, null, 2)}\n`,
);
console.log(`Stack catalogue: ${puzzles.length} unique technologies`);
