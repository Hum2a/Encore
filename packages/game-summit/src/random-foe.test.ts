import { dailySeed } from '@encore/engine-core';
import { describe, expect, it } from 'vitest';
import { battleSetup } from './battle-setup.js';
import { generateSummit, puzzleContext } from './generate.js';
import { summitContent } from './registry/content.js';

const ID = 'summit-random';
const DATE = '2026-11-25';
const { puzzle } = generateSummit(summitContent, ID, dailySeed(ID, DATE, 'medium'), DATE);

describe('randomFoe twist', () => {
  it("swaps the trainer's team for six random pool sets, same for everyone", () => {
    const context = puzzleContext(summitContent, puzzle);
    const red = summitContent.get('trainer', 'red@1').team.map((s) => s.id);
    const foe = context.trainer.team.map((s) => s.id);
    expect(foe).toHaveLength(6);
    expect(foe).not.toEqual(red);
    expect(puzzleContext(summitContent, puzzle).trainer.team.map((s) => s.id)).toEqual(foe);
    const mine = new Set(context.team.map((s) => s.speciesId));
    expect(context.trainer.team.some((s) => mine.has(s.speciesId))).toBe(false);
  });

  it('sends the random foe to the engine without the Summit-only modifier', () => {
    const setup = battleSetup(puzzle, 0);
    expect(setup.p2.team.map((s) => s.species)).toEqual(
      puzzleContext(summitContent, puzzle).trainer.team.map((s) => s.species),
    );
    expect(setup.format).not.toContain('randomFoe');
  });

  it('leaves ordinary challenges with the frozen team', () => {
    const daily = generateSummit(
      summitContent,
      'summit',
      dailySeed('summit', DATE, 'medium'),
      DATE,
    );
    expect(puzzleContext(summitContent, daily.puzzle).trainer.team.map((s) => s.id)).toEqual(
      summitContent.get('trainer', 'red@1').team.map((s) => s.id),
    );
  });
});
