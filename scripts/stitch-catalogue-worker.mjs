import { parentPort, workerData } from 'node:worker_threads';
import { practiceSeed } from '@encore/engine-core';
import { encode, stitchGameModule } from '@encore/game-stitch';

const { difficulty, index, id } = workerData;
const token = `stitch-cat-v2-${difficulty}-${String(index).padStart(4, '0')}`;
const seed = practiceSeed('stitch', token);
const { puzzle } = stitchGameModule.generate({ seed, difficulty });
const grade = stitchGameModule.gradeDifficulty(puzzle);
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
