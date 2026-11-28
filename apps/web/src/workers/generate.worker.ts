import { dailySeed, practiceSeed, stubGameModule } from '@encore/engine-core';
import { stitchGameModule } from '@encore/game-stitch';
import { weaveGameModule } from '@encore/game-weave';
import { quiltGameModule } from '@encore/game-quilt';
import { latticeGameModule } from '@encore/game-lattice';
import { polarGameModule } from '@encore/game-polar';
import { crestGameModule } from '@encore/game-crest';
import { rungGameModule } from '@encore/game-rung';
import { needleGameModule } from '@encore/game-needle';
import { meldGameModule } from '@encore/game-meld';
import { GLYPH_MODULES } from '@encore/game-glyph';
import { kinshipGameModule } from '@encore/game-kinship';
import { parlanceGameModule } from '@encore/game-parlance';
import { stackGameModule } from '@encore/game-stack';
import { groveGameModule } from '@encore/game-grove';
import { pokeguessGameModule } from '@encore/game-pokeguess';
import { ATLAS_MODULES } from '@encore/game-atlas';
import { SUMMIT_GENERATORS } from './summit-generators.js';

const modules = {
  stub: stubGameModule,
  stitch: stitchGameModule,
  weave: weaveGameModule,
  quilt: quiltGameModule,
  lattice: latticeGameModule,
  polar: polarGameModule,
  crest: crestGameModule,
  rung: rungGameModule,
  needle: needleGameModule,
  meld: meldGameModule,
  parlance: parlanceGameModule,
  stack: stackGameModule,
  kinship: kinshipGameModule,
  grove: groveGameModule,
  pokeguess: pokeguessGameModule,
  ...ATLAS_MODULES,
  ...GLYPH_MODULES,
} as const;

/** Summit challenges load on first use (see `summit-generators.ts`). */
const lazyModules = SUMMIT_GENERATORS;

self.onmessage = async (event: MessageEvent) => {
  const data = event.data as {
    type: string;
    id: string;
    seed: string;
    difficulty: string;
    mode?: string;
    date?: string;
    gameId?: string;
  };

  if (data.type !== 'generate') return;

  const gameId = data.gameId ?? 'stub';
  if (gameId === 'stub') {
    self.postMessage({
      type: 'error',
      id: data.id,
      message: 'Stub is not available for generation',
    });
    return;
  }
  const mod =
    modules[gameId as keyof typeof modules] ??
    (await lazyModules[gameId]?.().catch(() => undefined));
  if (!mod) {
    self.postMessage({
      type: 'error',
      id: data.id,
      message: `Unknown game: ${gameId}`,
    });
    return;
  }

  try {
    const seed =
      (data.mode === 'daily' || data.mode === 'archive') && data.date && data.gameId
        ? dailySeed(data.gameId, data.date, data.difficulty)
        : data.mode === 'practice' && data.gameId
          ? practiceSeed(data.gameId, data.seed)
          : data.seed;

    const { puzzle, solution } = mod.generate({
      seed,
      difficulty: data.difficulty as 'easy' | 'medium' | 'hard',
      ...(data.date ? { date: data.date } : {}),
    });

    self.postMessage({
      type: 'generated',
      id: data.id,
      puzzle,
      solution,
    });
  } catch (err) {
    self.postMessage({
      type: 'error',
      id: data.id,
      message: err instanceof Error ? err.message : 'Generation failed',
    });
  }
};

export type WorkerPuzzle = unknown;
export type WorkerPlayState = unknown;
