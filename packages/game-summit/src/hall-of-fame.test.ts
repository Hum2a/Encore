import { describe, expect, it } from 'vitest';
import { craftBattle } from './__fixtures__/records.js';
import { hallOfFameEntry } from './hall-of-fame.js';
import { summitGameModule } from './summit-module.js';
import type { SummitMove } from './types.js';

const { puzzle } = summitGameModule.generate({ seed: 'hof-test', difficulty: 'medium' });
const run = (...moves: SummitMove[]) =>
  moves.reduce(
    (state, move) => summitGameModule.applyMove(state, move).state,
    summitGameModule.init(puzzle),
  );
const allSix = [0, 1, 2, 3, 4, 5];
const meta = { mode: 'daily', day: '2026-11-02', wonAt: '2026-11-02T10:00:00.000Z' };

describe('hallOfFameEntry', () => {
  it('records a win with the team, lead and score', () => {
    const won = run(
      { type: 'lead', idx: 2 },
      { type: 'start' },
      ...craftBattle({ turn: 19, outcome: 'won', pFainted: [0, 1], rFainted: allSix }).map(
        (record) => ({ type: 'turn' as const, record }),
      ),
    );
    const entry = hallOfFameEntry(won, meta)!;
    expect(entry).toMatchObject({
      mode: 'daily',
      day: '2026-11-02',
      lead: 2,
      turns: 19,
      left: 4,
      teamSetIds: puzzle.teamSetIds,
    });
    expect(entry.score).toBeGreaterThan(0);
    expect(entry.id).toMatch(/^S\d+\|.+#[0-9a-z]+$/);
  });

  it('ignores losses, forfeits and unfinished battles', () => {
    const lost = run(
      { type: 'start' },
      ...craftBattle({ turn: 9, outcome: 'lost', pFainted: allSix, rFainted: [0] }).map(
        (record) => ({ type: 'turn' as const, record }),
      ),
    );
    expect(hallOfFameEntry(lost, meta)).toBeNull();
    expect(hallOfFameEntry(run({ type: 'start' }), meta)).toBeNull();
    expect(hallOfFameEntry(run({ type: 'start' }, { type: 'forfeit' }), meta)).toBeNull();
  });
});
