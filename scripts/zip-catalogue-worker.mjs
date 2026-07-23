import { parentPort, workerData } from 'node:worker_threads';
import { practiceSeed } from '@encore/engine-core';
import { encode, zipGameModule } from '@encore/game-zip';

const { difficulty, index, id } = workerData;
const token = `zip-cat-v2-${difficulty}-${String(index).padStart(4, '0')}`;
const seed = practiceSeed('zip', token);
const { puzzle } = zipGameModule.generate({ seed, difficulty });
const grade = zipGameModule.gradeDifficulty(puzzle);
parentPort.postMessage({
  id,
  token,
  difficulty,
  seed,
  generatorVersion: puzzle.version,
  encoded: encode(puzzle),
  qualityScore: grade.score,
  gradedBand: grade.band,
});
