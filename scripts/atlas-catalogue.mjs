import { writeFile } from 'node:fs/promises';
import { ATLAS_CONTINENT_GAMES, ATLAS_MODULES, answerPoolForScope } from '@encore/game-atlas';
import { practiceSeed } from '@encore/engine-core';

async function writeCatalogue(gameId, version, tokenPrefix) {
  const mod = ATLAS_MODULES[gameId];
  const pool = answerPoolForScope(
    mod.generate({
      seed: practiceSeed(gameId, 'probe'),
      difficulty: 'medium',
    }).puzzle.scope,
  );
  const puzzles = [];
  for (let index = 0; index < pool.length; index++) {
    const token = `${tokenPrefix}-${String(index).padStart(4, '0')}`;
    const { puzzle } = mod.generate({
      seed: practiceSeed(gameId, token),
      difficulty: 'medium',
    });
    puzzles.push({
      id: puzzles.length + 1,
      token,
      difficulty: 'medium',
      seed: token,
      generatorVersion: 1,
      encoded: mod.encode(puzzle),
    });
  }
  const counts = { medium: puzzles.length, total: puzzles.length };
  await writeFile(
    `apps/web/public/catalogues/${version}.json`,
    `${JSON.stringify({ version, gameId, counts, puzzles }, null, 2)}\n`,
  );
  console.log(`${gameId} catalogue: ${puzzles.length} countries`);
}

await writeCatalogue('atlas', 'atlas-v1', 'atlas-cat-v1-medium');
for (const game of ATLAS_CONTINENT_GAMES) {
  await writeCatalogue(game.id, `${game.id}-v1`, `${game.scope}-cat-v1-medium`);
}
