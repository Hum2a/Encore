import { describe, expect, it } from 'vitest';
import { craftBattle, type CraftOptions } from './__fixtures__/records.js';
import { summitContent } from './registry/content.js';
import { shareSquares, shareVariant, summitShareCard, summitShareText } from './share.js';
import { summitGameModule } from './summit-module.js';
import type { SummitMove } from './types.js';

const { puzzle } = summitGameModule.generate({ seed: 'share-test', difficulty: 'medium' });
const run = (...moves: SummitMove[]) =>
  moves.reduce(
    (state, move) => summitGameModule.applyMove(state, move).state,
    summitGameModule.init(puzzle),
  );
const options = { day: '2026-11-01', url: 'https://encore.casa/summit' };
const allSix = [0, 1, 2, 3, 4, 5];
const battle = (final: CraftOptions): SummitMove[] =>
  craftBattle(final).map((record) => ({ type: 'turn', record }));

const variants = {
  won: run(
    { type: 'start' },
    ...battle({ turn: 19, outcome: 'won', pFainted: [0, 2, 4], pHp: 0.82, rFainted: allSix }),
  ),
  lost: run(
    { type: 'start' },
    ...battle({ turn: 22, outcome: 'lost', pFainted: allSix, rFainted: [0, 1, 2] }),
  ),
  draw: run(
    { type: 'start' },
    ...battle({ turn: 30, outcome: 'tie', pFainted: allSix, rFainted: allSix }),
  ),
  forfeit: run({ type: 'start' }, ...battle({ turn: 4, pFainted: [1], rFainted: [0] }), {
    type: 'forfeit',
  }),
  void: run({ type: 'start' }, { type: 'void', reason: 'replay_rejected' }),
};

describe('summitShareText', () => {
  it('writes each variant', () => {
    expect(summitShareText(variants.won, options)).toBe(
      [
        "Summit 2026-11-01 - Red's Classic",
        'Beat Red in 19 turns with 3 left',
        'You  ⬛🟩⬛🟩⬛🟩',
        'Red  ⬛⬛⬛⬛⬛⬛',
        'Battle Score 736',
        'https://encore.casa/summit',
      ].join('\n'),
    );
    expect(summitShareText(variants.lost, options)).toContain(
      'Lost to Red after 22 turns, 3/6 knocked out\nYou  ⬛⬛⬛⬛⬛⬛\nRed  ⬛⬛⬛🟥🟥🟥\nBattle Score 120',
    );
    expect(summitShareText(variants.draw, options)).toContain(
      'A draw on turn 30: both teams fell\nYou  ⬛⬛⬛⬛⬛⬛\nRed  ⬛⬛⬛⬛⬛⬛\nBattle Score 200',
    );
    expect(summitShareText(variants.forfeit, options)).toContain(
      'Gave up on turn 4, 1/6 knocked out\nYou  🟩⬛🟩🟩🟩🟩\nRed  ⬛🟥🟥🟥🟥🟥\nBattle Score 40',
    );
    expect(summitShareText(variants.void, options)).toBe(
      [
        "Summit 2026-11-01 - Red's Classic",
        'This battle was voided. No result was recorded.',
        'https://encore.casa/summit',
      ].join('\n'),
    );
    expect(Object.entries(variants).map(([name, state]) => [name, shareVariant(state)])).toEqual([
      ['won', 'won'],
      ['lost', 'lost'],
      ['draw', 'draw'],
      ['forfeit', 'forfeit'],
      ['void', 'void'],
    ]);
  });

  it('is undefined until the battle is over', () => {
    expect(summitShareText(run(), options)).toBeUndefined();
    expect(summitShareText(run({ type: 'start' }), options)).toBeUndefined();
    expect(shareSquares(run({ type: 'start' }))).toBe('🟩🟩🟩🟩🟩🟩');
  });

  it('never names a Pokémon, move or item', () => {
    const pool = summitContent.get('pool', 'gen3-classic@1').sets;
    const red = summitContent.get('trainer', 'red@1').team;
    const names = new Set<string>();
    for (const set of [...pool, ...red]) {
      names.add(set.species);
      if (set.item) names.add(set.item.name);
      for (const move of set.moves) names.add(move.name);
    }
    for (const [variant, state] of Object.entries(variants)) {
      const text = summitShareText(state, options)!.toLowerCase();
      for (const name of names) {
        expect(text.includes(name.toLowerCase()), `${variant} mentions ${name}`).toBe(false);
      }
      expect(text).not.toMatch(/[‐-―]/);
    }
  });
});

describe('summitShareCard', () => {
  it('carries the headline, score and which of the six are down', () => {
    const card = summitShareCard(variants.won, { day: '2026-11-01', revealTeam: true })!;
    expect(card).toMatchObject({
      variant: 'won',
      title: "Summit 2026-11-01 - Red's Classic",
      trainer: 'Red',
    });
    expect(card.headline).toMatch(/^Beat Red in 19 turns/);
    expect(card.score).toBeGreaterThan(0);
    expect(card.team.map((m) => m.fainted)).toEqual([true, false, true, false, true, false]);
    expect(card.team.every((m) => typeof m.species === 'string')).toBe(true);
  });

  it('hides the team when asked (today’s official battle)', () => {
    const card = summitShareCard(variants.lost, { day: '2026-11-01', revealTeam: false })!;
    expect(card.team.every((m) => m.species === null)).toBe(true);
    expect(card.team.every((m) => m.fainted)).toBe(true);
  });

  it('has no score for a void battle and nothing before the end', () => {
    expect(summitShareCard(variants.void, { day: 'x', revealTeam: true })!.score).toBeNull();
    expect(summitShareCard(run({ type: 'start' }), { day: 'x', revealTeam: true })).toBeUndefined();
  });
});
