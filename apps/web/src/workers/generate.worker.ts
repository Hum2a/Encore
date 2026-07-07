import { dailySeed, practiceSeed, stubGameModule } from '@encore/engine-core';
import type { StubPlayState, StubPuzzle } from '@encore/engine-core';

self.onmessage = (event: MessageEvent) => {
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

  try {
    const seed =
      (data.mode === 'daily' || data.mode === 'archive') && data.date && data.gameId
        ? dailySeed(data.gameId, data.date, data.difficulty)
        : data.mode === 'practice' && data.gameId
          ? practiceSeed(data.gameId, data.seed)
          : data.seed;

    const { puzzle, solution } = stubGameModule.generate({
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

export type WorkerPuzzle = StubPuzzle;
export type WorkerPlayState = StubPlayState;
