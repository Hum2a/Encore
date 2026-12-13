/**
 * Dev-only harness for `e2e/summit-determinism.spec.ts` (section 14): the
 * browser runs a journal through the real battle worker and returns each
 * step's log hash, which must equal Node's. Nothing in the app imports this
 * module, so it never reaches a production bundle.
 */
import { battlePuzzle, battleSetup, decodeSummit, summitContent } from '@encore/game-summit';
import { loadSummitContent } from '@encore/game-summit/lazy';
import type { Action } from '@encore/battle-engine';
import { takeBattleClient } from '../engine.js';

export async function runJournal(
  gameId: string,
  encodedPuzzle: string,
  lead: number,
  actions: readonly Action[],
  drafted?: readonly number[],
): Promise<{ hashes: number[]; outcome: string; ms: number }> {
  await loadSummitContent(gameId, false);
  const puzzle = decodeSummit(summitContent, encodedPuzzle, gameId);
  const started = performance.now();
  const client = await takeBattleClient().client;
  try {
    const playerPuzzle = battlePuzzle(drafted ? { puzzle, drafted } : { puzzle });
    let result = await client.init(battleSetup(playerPuzzle, lead));
    const hashes: number[] = [];
    for (const action of actions) {
      result = await client.choose(action);
      hashes.push(result.record!.logHash);
    }
    return { hashes, outcome: result.state.outcome, ms: performance.now() - started };
  } finally {
    await client.dispose().catch(() => undefined);
  }
}
