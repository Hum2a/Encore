import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { dailySeed, practiceSeed } from '@encore/engine-core';
import {
  PLANTS,
  TAXA,
  GROVE_BAND_COUNTS,
  MAX_GUESSES,
  RANKS,
  TAXONOMY_SOURCE,
  applyMove,
  comparePlants,
  decode,
  encode,
  getPlant,
  getTaxon,
  initPlay,
  groveGameModule as game,
  groveScoreLabel,
  groveShareGrid,
  groveShareText,
  nextHint,
  resolvePlantName,
  searchPlants,
  validateSavedPlay,
  visibleTree,
  type GrovePlayState,
} from './index.js';

const plant = (name: string) => resolvePlantName(name)!;
const puzzleFor = (name: string) => ({
  version: 1,
  taxonomyVersion: 1,
  targetId: plant(name).id,
  difficulty: plant(name).difficulty,
  maxGuesses: MAX_GUESSES,
});
const guess = (state: GrovePlayState, name: string) =>
  applyMove(state, { type: 'guess', plantId: plant(name).id });

describe('frozen taxonomy', () => {
  it('pins the full v1 catalogue and taxonomy snapshot', () => {
    expect(
      createHash('sha256')
        .update(JSON.stringify({ plants: PLANTS, taxa: TAXA }))
        .digest('hex'),
    ).toBe('9ad19a7a78afa07ef4970a68e98e8121647579afd435fbefba3d786688732b08');
  });
  it('has 151 unique species and provenance', () => {
    expect(PLANTS).toHaveLength(151);
    expect(new Set(PLANTS.map((a) => a.id)).size).toBe(151);
    expect(GROVE_BAND_COUNTS).toEqual({ easy: 60, medium: 56, hard: 35 });
    expect(TAXONOMY_SOURCE.license).toBe('CC BY 4.0');
    expect(TAXONOMY_SOURCE.datasetKey).toBe('d7dddbf4-2cf0-4f39-9b2a-bb099caae36c');
    expect(Object.isFrozen(PLANTS)).toBe(true);
    for (const a of PLANTS) {
      expect(a.lineage[0]).toBe('6');
      expect(a.lineage[a.lineage.length - 1]).toBe(a.id);
      expect(getTaxon(a.id).rank).toBe('species');
      expect(resolvePlantName(a.scientificName)?.id).toBe(a.id);
      let previousRank = -1;
      a.lineage.forEach((id, i) => {
        const node = getTaxon(id);
        expect(node.parentId).toBe(i === 0 ? null : a.lineage[i - 1]);
        expect(RANKS.indexOf(node.rank)).toBeGreaterThan(previousRank);
        previousRank = RANKS.indexOf(node.rank);
      });
    }
    expect(new Set(TAXA.map((t) => t.id)).size).toBe(TAXA.length);
  });
  it('searches common, scientific and synonym names without arbitrary ambiguous resolution', () => {
    expect(resolvePlantName('  TOMATO ')?.scientificName).toBe('Solanum lycopersicum');
    expect(resolvePlantName('Zea mays')?.name).toBe('Maize');
    expect(resolvePlantName('corn')?.name).toBe('Maize');
    expect(resolvePlantName('kiwi')?.name).toBe('Kiwifruit');
    expect(resolvePlantName('rose')?.name).toBe('China rose');
    expect(searchPlants('rose').length).toBeGreaterThan(1);
    expect(searchPlants('solanum')[0]?.name).toBe('Tomato');
    expect(searchPlants('xxxx')).toEqual([]);
    expect(searchPlants('')).toEqual([]);
    expect(searchPlants('oak', 0)).toEqual([]);
  });
  it.each([
    ['Tomato', 'Potato', 'genus'],
    ['Tomato', 'Tobacco', 'family'],
    ['Tomato', 'Sweet potato', 'order'],
    ['Tomato', 'Sunflower', 'class'],
    ['Tomato', 'Scots pine', 'phylum'],
    ['Tomato', 'Common liverwort', 'kingdom'],
    ['Tomato', 'Tomato', 'species'],
  ])('compares %s and %s at %s', (a, b, rank) => {
    const feedback = comparePlants(plant(a).id, plant(b).id);
    expect(getTaxon(feedback.sharedTaxonId).rank).toBe(rank);
    expect(comparePlants(plant(b).id, plant(a).id).sharedTaxonId).toBe(feedback.sharedTaxonId);
  });
});

describe('generation and replay', () => {
  it('pins v1 output for daily and practice seeds', () => {
    expect(
      encode(
        game.generate({ seed: dailySeed('grove', '2026-10-17', 'medium'), difficulty: 'medium' })
          .puzzle,
      ),
    ).toBe('G1|1|medium|20|3034871');
    expect(
      encode(
        game.generate({ seed: dailySeed('grove', '2026-10-17', 'hard'), difficulty: 'hard' })
          .puzzle,
      ),
    ).toBe('G1|1|hard|20|2867589');
    expect(
      encode(
        game.generate({ seed: dailySeed('grove', '2026-10-17', 'easy'), difficulty: 'easy' })
          .puzzle,
      ),
    ).toBe('G1|1|easy|20|6109699');
    expect(
      game.generate({
        seed: practiceSeed('grove', 'grove-cat-v1-easy-0000'),
        difficulty: 'easy',
      }).puzzle.targetId,
    ).toBe(plant('Tomato').id);
  });
  it('is byte-identical, uniquely solved and band-correct over many seeds', () => {
    for (const difficulty of game.difficulties)
      for (let i = 0; i < 100; i++) {
        const options = { difficulty, seed: `grove-fixture-${i}` };
        const a = game.generate(options);
        expect(JSON.stringify(game.generate(options))).toBe(JSON.stringify(a));
        expect(getPlant(a.puzzle.targetId).difficulty).toBe(difficulty);
        expect(game.solve(a.puzzle, 2)).toEqual([a.solution]);
        expect(game.isUnique(a.puzzle)).toBe(true);
        expect(decode(encode(a.puzzle))).toEqual(a.puzzle);
        expect(game.gradeDifficulty(a.puzzle).band).toBe(difficulty);
      }
  });
  it('curates each species once and rejects mismatched or out of bounds catalogue ids', () => {
    const targets = [];
    for (const difficulty of game.difficulties)
      for (let index = 0; index < GROVE_BAND_COUNTS[difficulty]; index++) {
        const token = `grove-cat-v1-${difficulty}-${String(index).padStart(4, '0')}`;
        targets.push(
          game.generate({ seed: practiceSeed('grove', token), difficulty }).puzzle.targetId,
        );
      }
    expect(new Set(targets).size).toBe(PLANTS.length);
    expect(() =>
      game.generate({
        seed: practiceSeed('grove', 'grove-cat-v1-hard-9999'),
        difficulty: 'hard',
      }),
    ).toThrow();
    expect(() =>
      game.generate({
        seed: practiceSeed('grove', 'grove-cat-v1-hard-0000'),
        difficulty: 'easy',
      }),
    ).toThrow();
  });
  it.each([
    'G2|1|easy|20|2930137',
    'G1|2|easy|20|2930137',
    'G1|1|easy|21|2930137',
    'G1|1|easy|20|0',
    'G1|1|hard|20|2930137',
    'G1|1|easy|20|2930137|extra',
  ])('rejects malformed encoding %s', (value) => expect(() => decode(value)).toThrow());
  it('respects the solver cap', () => expect(game.solve(puzzleFor('Tomato'), 0)).toEqual([]));
});

describe('play', () => {
  it('rejects unknown and duplicate guesses without mutation', () => {
    const state = initPlay(puzzleFor('Tomato'));
    expect(applyMove(state, { type: 'guess', plantId: 'missing' })).toMatchObject({
      state,
      valid: false,
      reason: 'unknown',
    });
    const after = guess(state, 'Potato').state;
    const duplicate = guess(after, 'Potato');
    expect(duplicate.state).toBe(after);
    expect(duplicate.reason).toBe('duplicate');
    expect(state.guesses).toHaveLength(0);
  });
  it('wins on the twentieth guess and locks terminal moves', () => {
    let state = initPlay(puzzleFor('Tomato'));
    for (const a of PLANTS.filter((a) => a.id !== state.puzzle.targetId).slice(0, 19))
      state = applyMove(state, { type: 'guess', plantId: a.id }).state;
    const win = guess(state, 'Tomato');
    expect(win).toMatchObject({ valid: true, solved: true, failed: false });
    expect(win.state.guesses).toHaveLength(20);
    expect(guess(win.state, 'Potato').reason).toBe('locked');
    expect(applyMove(win.state, { type: 'reset' }).state).toEqual(initPlay(state.puzzle));
  });
  it('loses after twenty misses or giving up, and does not allow undo', () => {
    let state = initPlay(puzzleFor('Tomato'));
    for (const a of PLANTS.filter((a) => a.id !== state.puzzle.targetId).slice(0, 20))
      state = applyMove(state, { type: 'guess', plantId: a.id }).state;
    expect(game.isFailed(state)).toBe(true);
    expect(game.isSolved(state)).toBe(false);
    expect(guess(state, 'Tomato').valid).toBe(false);
    expect(applyMove(initPlay(puzzleFor('Tomato')), { type: 'give-up' })).toMatchObject({
      failed: true,
      solved: false,
      state: { gaveUp: true },
    });
    expect(applyMove(initPlay(puzzleFor('Tomato')), { type: 'undo' } as never).valid).toBe(false);
  });
  it('hints advance beyond existing feedback, stop at genus and consume no guesses', () => {
    let state = guess(initPlay(puzzleFor('Tomato')), 'Tobacco').state;
    expect(getTaxon(nextHint(state)!).rank).toBe('genus');
    state = applyMove(state, { type: 'hint' }).state;
    expect(state.guesses).toHaveLength(1);
    expect(state.hints).toHaveLength(1);
    expect(game.hint(state)).toBeNull();
    expect(applyMove(state, { type: 'hint' }).valid).toBe(false);
  });
  it('validates persisted marks, hints, puzzle identity and terminal state', () => {
    const initial = initPlay(puzzleFor('Tomato'));
    const state = applyMove(guess(initial, 'Potato').state, { type: 'give-up' }).state;
    expect(validateSavedPlay(initial.puzzle, JSON.parse(JSON.stringify(state)))).toBe(true);
    expect(validateSavedPlay(puzzleFor('Potato'), state)).toBe(false);
    expect(validateSavedPlay(initial.puzzle, { ...state, status: 'won' })).toBe(false);
    expect(validateSavedPlay(initial.puzzle, { ...state, hints: [initial.puzzle.targetId] })).toBe(
      false,
    );
    expect(
      validateSavedPlay(initial.puzzle, {
        ...state,
        guesses: [{ ...state.guesses[0], sharedTaxonId: '6' }],
      }),
    ).toBe(false);
    expect(
      validateSavedPlay(initial.puzzle, {
        ...state,
        guesses: [...state.guesses, ...state.guesses],
      }),
    ).toBe(false);
    expect(validateSavedPlay(initial.puzzle, null)).toBe(false);
  });
  it('restores feasible interleaved hints and rejects skipped or repeated ranks', () => {
    const initial = initPlay(puzzleFor('Tomato'));
    const hinted = applyMove(initial, { type: 'hint' }).state;
    const family = guess(hinted, 'Tobacco').state;
    const genus = applyMove(family, { type: 'hint' }).state;
    const won = guess(genus, 'Tomato').state;
    expect(validateSavedPlay(initial.puzzle, won)).toBe(true);
    expect(validateSavedPlay(initial.puzzle, { ...initial, hints: genus.hints })).toBe(false);
    expect(
      validateSavedPlay(initial.puzzle, { ...genus, hints: [...genus.hints, ...genus.hints] }),
    ).toBe(false);
    expect(
      validateSavedPlay(initial.puzzle, {
        ...guess(initial, 'Tomato').state,
        hints: [getPlant(initial.puzzle.targetId).lineage.at(-2)!],
      }),
    ).toBe(false);
  });
  it('never exposes unrevealed answer ancestry through the visible tree', () => {
    const initial = initPlay(puzzleFor('Tomato'));
    expect(visibleTree(initial).map((node) => node.id)).toEqual(['6']);
    const state = guess(initial, 'Common liverwort').state;
    const tree = visibleTree(state);
    expect(tree.some((node) => node.name === 'Solanaceae')).toBe(false);
    expect(tree.some((node) => node.name === 'Magnoliopsida')).toBe(false);
    expect(tree.some((node) => node.id === initial.puzzle.targetId)).toBe(false);
    expect(
      visibleTree(applyMove(state, { type: 'give-up' }).state).some(
        (node) => node.id === initial.puzzle.targetId,
      ),
    ).toBe(true);
  });
  it('shares spoiler-free feedback and includes hint usage', () => {
    const initial = initPlay(puzzleFor('Tomato'));
    expect(groveShareText(initial, 'Practice')).toBeUndefined();
    const withHint = applyMove(initial, { type: 'hint' }).state;
    const win = guess(guess(withHint, 'Potato').state, 'Tomato').state;
    expect(groveScoreLabel(win)).toBe('2/20');
    expect(groveShareGrid(win)).toBe('🟥🎯');

    const text = groveShareText(win, '2026-10-17');
    expect(text).toBeDefined();
    expect(text).toContain('2/20');
    expect(text).toContain('Hints: 1');
    expect(text).toContain('🟥🎯');
    expect(text).toContain('Cladistic depth: Species (7/7)');
    expect(text).not.toContain('Tomato');
    expect(text).not.toContain('Solanum');

    const gaveUpAfterGuess = applyMove(guess(initial, 'Potato').state, { type: 'give-up' }).state;
    const gaveUpText = groveShareText(gaveUpAfterGuess, '2026-10-17');
    expect(gaveUpText).toContain('X/20');
    expect(gaveUpText).toContain('🟥');
    expect(gaveUpText).toContain('Deepest rank: Genus (6/7)');

    const gaveUpEmpty = applyMove(initial, { type: 'give-up' }).state;
    expect(groveShareText(gaveUpEmpty, 'Practice')).toContain('Gave up');
    expect(groveShareText(gaveUpEmpty, 'Practice')).toContain('Encore Grove');
  });

  it('maps each guess to a single color based on closeness in a scalable one-line grid', () => {
    let state = initPlay(puzzleFor('Tomato'));
    state = guess(state, 'Common liverwort').state;
    state = guess(state, 'Scots pine').state;
    state = guess(state, 'Sunflower').state;
    state = guess(state, 'Sweet potato').state;
    state = guess(state, 'Tobacco').state;
    state = guess(state, 'Potato').state;
    state = guess(state, 'Tomato').state;

    expect(groveShareGrid(state)).toBe('🟦🟪🟩🟨🟧🟥🎯');
    const text = groveShareText(state, '2026-10-17');
    expect(text).toContain('7/20');
    expect(text).toContain('🟦🟪🟩🟨🟧🟥🎯');
    expect(text).toContain('Cladistic depth: Species (7/7)');
  });
  it('rejects a library witness that is not on the Plantae root', () => {
    const state = initPlay(puzzleFor('Tomato'));
    const result = applyMove(state, {
      type: 'guess',
      plantId: '999',
      witness: {
        version: 'gbif-2023-08-28-v1',
        record: [
          999,
          'Ficus carica',
          'Fig',
          [],
          [
            [6, 0, 'Plantae'],
            [999, 6, 'Ficus carica'],
          ],
        ],
        index: 0,
        siblings: [],
        count: 1,
        shardSiblings: [],
      },
    });
    expect(result.valid).toBe(false);
    expect(result.reason).toBe('unknown');
    expect(result.state).toBe(state);
  });
});
