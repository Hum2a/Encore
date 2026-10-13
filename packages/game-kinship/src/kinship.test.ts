import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { dailySeed, practiceSeed } from '@encore/engine-core';
import {
  ANIMALS,
  TAXA,
  KINSHIP_BAND_COUNTS,
  MAX_GUESSES,
  RANKS,
  TAXONOMY_SOURCE,
  applyMove,
  compareAnimals,
  decode,
  encode,
  getAnimal,
  getTaxon,
  initPlay,
  kinshipGameModule as game,
  kinshipScoreLabel,
  kinshipShareGrid,
  kinshipShareText,
  nextHint,
  resolveAnimalName,
  searchAnimals,
  validateSavedPlay,
  visibleTree,
  type KinshipPlayState,
} from './index.js';

const animal = (name: string) => resolveAnimalName(name)!;
const puzzleFor = (name: string) => ({
  version: 1,
  taxonomyVersion: 1,
  targetId: animal(name).id,
  difficulty: animal(name).difficulty,
  maxGuesses: MAX_GUESSES,
});
const guess = (state: KinshipPlayState, name: string) =>
  applyMove(state, { type: 'guess', animalId: animal(name).id });

describe('frozen taxonomy', () => {
  it('pins the full v1 catalogue and taxonomy snapshot', () => {
    expect(
      createHash('sha256')
        .update(JSON.stringify({ animals: ANIMALS, taxa: TAXA }))
        .digest('hex'),
    ).toBe('7ac1459c9b5e851b52b770c6374f1749ca33d5bdde2082887855fe5fdf60ee8a');
  });
  it('has 149 unique species and provenance', () => {
    expect(ANIMALS).toHaveLength(149);
    expect(new Set(ANIMALS.map((a) => a.id)).size).toBe(149);
    expect(TAXONOMY_SOURCE.license).toBe('CC BY 4.0');
    expect(TAXONOMY_SOURCE.datasetKey).toBe('d7dddbf4-2cf0-4f39-9b2a-bb099caae36c');
    expect(Object.isFrozen(ANIMALS)).toBe(true);
    for (const a of ANIMALS) {
      expect(a.lineage[0]).toBe('1');
      expect(a.lineage[a.lineage.length - 1]).toBe(a.id);
      expect(getTaxon(a.id).rank).toBe('species');
      expect(resolveAnimalName(a.scientificName)?.id).toBe(a.id);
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
    expect(resolveAnimalName('  LION ')?.scientificName).toBe('Panthera leo');
    expect(resolveAnimalName('Homo sapiens')?.name).toBe('Human');
    expect(resolveAnimalName('gray wolf')?.name).toBe('Grey wolf');
    expect(resolveAnimalName('rhino')).toBeNull();
    expect(searchAnimals('rhino').length).toBeGreaterThan(1);
    expect(searchAnimals('panthera')[0]?.name).toBe('Lion');
    expect(searchAnimals('xxxx')).toEqual([]);
    expect(searchAnimals('')).toEqual([]);
    expect(searchAnimals('cat', 0)).toEqual([]);
  });
  it.each([
    ['Lion', 'Tiger', 'genus'],
    ['Lion', 'Domestic cat', 'family'],
    ['Lion', 'Grey wolf', 'order'],
    ['Lion', 'Human', 'class'],
    ['Lion', 'Common frog', 'phylum'],
    ['Lion', 'Monarch butterfly', 'kingdom'],
    ['Lion', 'Lion', 'species'],
  ])('compares %s and %s at %s', (a, b, rank) => {
    const feedback = compareAnimals(animal(a).id, animal(b).id);
    expect(getTaxon(feedback.sharedTaxonId).rank).toBe(rank);
    expect(compareAnimals(animal(b).id, animal(a).id).sharedTaxonId).toBe(feedback.sharedTaxonId);
  });
});

describe('generation and replay', () => {
  it('pins v1 output for daily and practice seeds', () => {
    expect(
      encode(
        game.generate({ seed: dailySeed('kinship', '2026-10-09', 'medium'), difficulty: 'medium' })
          .puzzle,
      ),
    ).toBe('K1|1|medium|20|2459658');
    expect(
      encode(
        game.generate({ seed: dailySeed('kinship', '2026-10-09', 'hard'), difficulty: 'hard' })
          .puzzle,
      ),
    ).toBe('K1|1|hard|20|2157949');
    expect(
      encode(
        game.generate({ seed: dailySeed('kinship', '2026-10-09', 'easy'), difficulty: 'easy' })
          .puzzle,
      ),
    ).toBe('K1|1|easy|20|2440735');
    expect(
      game.generate({
        seed: practiceSeed('kinship', 'kinship-cat-v1-easy-0000'),
        difficulty: 'easy',
      }).puzzle.targetId,
    ).toBe(animal('Lion').id);
  });
  it('is byte-identical, uniquely solved and band-correct over many seeds', () => {
    for (const difficulty of game.difficulties)
      for (let i = 0; i < 100; i++) {
        const options = { difficulty, seed: `kinship-fixture-${i}` };
        const a = game.generate(options);
        expect(JSON.stringify(game.generate(options))).toBe(JSON.stringify(a));
        expect(getAnimal(a.puzzle.targetId).difficulty).toBe(difficulty);
        expect(game.solve(a.puzzle, 2)).toEqual([a.solution]);
        expect(game.isUnique(a.puzzle)).toBe(true);
        expect(decode(encode(a.puzzle))).toEqual(a.puzzle);
        expect(game.gradeDifficulty(a.puzzle).band).toBe(difficulty);
      }
  });
  it('curates each species once and rejects mismatched or out of bounds catalogue ids', () => {
    const targets = [];
    for (const difficulty of game.difficulties)
      for (let index = 0; index < KINSHIP_BAND_COUNTS[difficulty]; index++) {
        const token = `kinship-cat-v1-${difficulty}-${String(index).padStart(4, '0')}`;
        targets.push(
          game.generate({ seed: practiceSeed('kinship', token), difficulty }).puzzle.targetId,
        );
      }
    expect(new Set(targets).size).toBe(ANIMALS.length);
    expect(() =>
      game.generate({
        seed: practiceSeed('kinship', 'kinship-cat-v1-hard-9999'),
        difficulty: 'hard',
      }),
    ).toThrow();
    expect(() =>
      game.generate({
        seed: practiceSeed('kinship', 'kinship-cat-v1-hard-0000'),
        difficulty: 'easy',
      }),
    ).toThrow();
  });
  it.each([
    'K2|1|easy|20|5219404',
    'K1|2|easy|20|5219404',
    'K1|1|easy|21|5219404',
    'K1|1|easy|20|0',
    'K1|1|hard|20|5219404',
    'K1|1|easy|20|5219404|extra',
  ])('rejects malformed encoding %s', (value) => expect(() => decode(value)).toThrow());
  it('respects the solver cap', () => expect(game.solve(puzzleFor('Lion'), 0)).toEqual([]));
});

describe('play', () => {
  it('rejects unknown and duplicate guesses without mutation', () => {
    const state = initPlay(puzzleFor('Lion'));
    expect(applyMove(state, { type: 'guess', animalId: 'missing' })).toMatchObject({
      state,
      valid: false,
      reason: 'unknown',
    });
    const after = guess(state, 'Tiger').state;
    const duplicate = guess(after, 'Tiger');
    expect(duplicate.state).toBe(after);
    expect(duplicate.reason).toBe('duplicate');
    expect(state.guesses).toHaveLength(0);
  });
  it('wins on the twentieth guess and locks terminal moves', () => {
    let state = initPlay(puzzleFor('Lion'));
    for (const a of ANIMALS.filter((a) => a.id !== state.puzzle.targetId).slice(0, 19))
      state = applyMove(state, { type: 'guess', animalId: a.id }).state;
    const win = guess(state, 'Lion');
    expect(win).toMatchObject({ valid: true, solved: true, failed: false });
    expect(win.state.guesses).toHaveLength(20);
    expect(guess(win.state, 'Tiger').reason).toBe('locked');
    expect(applyMove(win.state, { type: 'reset' }).state).toEqual(initPlay(state.puzzle));
  });
  it('loses after twenty misses or giving up, and does not allow undo', () => {
    let state = initPlay(puzzleFor('Lion'));
    for (const a of ANIMALS.filter((a) => a.id !== state.puzzle.targetId).slice(0, 20))
      state = applyMove(state, { type: 'guess', animalId: a.id }).state;
    expect(game.isFailed(state)).toBe(true);
    expect(game.isSolved(state)).toBe(false);
    expect(guess(state, 'Lion').valid).toBe(false);
    expect(applyMove(initPlay(puzzleFor('Lion')), { type: 'give-up' })).toMatchObject({
      failed: true,
      solved: false,
      state: { gaveUp: true },
    });
    expect(applyMove(initPlay(puzzleFor('Lion')), { type: 'undo' } as never).valid).toBe(false);
  });
  it('hints advance beyond existing feedback, stop at genus and consume no guesses', () => {
    let state = guess(initPlay(puzzleFor('Lion')), 'Domestic cat').state;
    expect(getTaxon(nextHint(state)!).rank).toBe('genus');
    state = applyMove(state, { type: 'hint' }).state;
    expect(state.guesses).toHaveLength(1);
    expect(state.hints).toHaveLength(1);
    expect(game.hint(state)).toBeNull();
    expect(applyMove(state, { type: 'hint' }).valid).toBe(false);
  });
  it('validates persisted marks, hints, puzzle identity and terminal state', () => {
    const initial = initPlay(puzzleFor('Lion'));
    const state = applyMove(guess(initial, 'Tiger').state, { type: 'give-up' }).state;
    expect(validateSavedPlay(initial.puzzle, JSON.parse(JSON.stringify(state)))).toBe(true);
    expect(validateSavedPlay(puzzleFor('Tiger'), state)).toBe(false);
    expect(validateSavedPlay(initial.puzzle, { ...state, status: 'won' })).toBe(false);
    expect(validateSavedPlay(initial.puzzle, { ...state, hints: [initial.puzzle.targetId] })).toBe(
      false,
    );
    expect(
      validateSavedPlay(initial.puzzle, {
        ...state,
        guesses: [{ ...state.guesses[0], sharedTaxonId: '1' }],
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
    const initial = initPlay(puzzleFor('Lion'));
    const hinted = applyMove(initial, { type: 'hint' }).state;
    const family = guess(hinted, 'Domestic cat').state;
    const genus = applyMove(family, { type: 'hint' }).state;
    const won = guess(genus, 'Lion').state;
    expect(validateSavedPlay(initial.puzzle, won)).toBe(true);
    expect(validateSavedPlay(initial.puzzle, { ...initial, hints: genus.hints })).toBe(false);
    expect(
      validateSavedPlay(initial.puzzle, { ...genus, hints: [...genus.hints, ...genus.hints] }),
    ).toBe(false);
    expect(
      validateSavedPlay(initial.puzzle, {
        ...guess(initial, 'Lion').state,
        hints: [getAnimal(initial.puzzle.targetId).lineage.at(-2)!],
      }),
    ).toBe(false);
  });
  it('never exposes unrevealed answer ancestry through the visible tree', () => {
    const initial = initPlay(puzzleFor('Lion'));
    expect(visibleTree(initial).map((node) => node.id)).toEqual(['1']);
    const state = guess(initial, 'Common frog').state;
    const tree = visibleTree(state);
    expect(tree.some((node) => node.name === 'Felidae')).toBe(false);
    expect(tree.some((node) => node.name === 'Mammalia')).toBe(false);
    expect(tree.some((node) => node.id === initial.puzzle.targetId)).toBe(false);
    expect(
      visibleTree(applyMove(state, { type: 'give-up' }).state).some(
        (node) => node.id === initial.puzzle.targetId,
      ),
    ).toBe(true);
  });
  it('shares spoiler-free feedback and includes hint usage', () => {
    const initial = initPlay(puzzleFor('Lion'));
    expect(kinshipShareText(initial, 'Practice')).toBeUndefined();
    const withHint = applyMove(initial, { type: 'hint' }).state;
    const win = guess(guess(withHint, 'Tiger').state, 'Lion').state;
    expect(kinshipScoreLabel(win)).toBe('2/20');
    expect(kinshipShareGrid(win)).toBe('🟥🎯');

    const text = kinshipShareText(win, '2026-10-09');
    expect(text).toBeDefined();
    expect(text).toContain('2/20');
    expect(text).toContain('Hints: 1');
    expect(text).toContain('🟥🎯');
    expect(text).toContain('Cladistic depth: Species (7/7)');
    expect(text).not.toContain('Lion');
    expect(text).not.toContain('Panthera');

    const gaveUpAfterGuess = applyMove(guess(initial, 'Tiger').state, { type: 'give-up' }).state;
    const gaveUpText = kinshipShareText(gaveUpAfterGuess, '2026-10-09');
    expect(gaveUpText).toContain('X/20');
    expect(gaveUpText).toContain('🟥');
    expect(gaveUpText).toContain('Deepest rank: Genus (6/7)');

    const gaveUpEmpty = applyMove(initial, { type: 'give-up' }).state;
    expect(kinshipShareText(gaveUpEmpty, 'Practice')).toContain('Gave up');
  });

  it('maps each guess to a single color based on closeness in a scalable one-line grid', () => {
    let state = initPlay(puzzleFor('Lion'));
    state = guess(state, 'Monarch butterfly').state;
    state = guess(state, 'Common frog').state;
    state = guess(state, 'Human').state;
    state = guess(state, 'Grey wolf').state;
    state = guess(state, 'Domestic cat').state;
    state = guess(state, 'Tiger').state;
    state = guess(state, 'Lion').state;

    expect(kinshipShareGrid(state)).toBe('🟦🟪🟩🟨🟧🟥🎯');
    const text = kinshipShareText(state, '2026-10-13');
    expect(text).toContain('7/20');
    expect(text).toContain('🟦🟪🟩🟨🟧🟥🎯');
    expect(text).toContain('Cladistic depth: Species (7/7)');
  });
});
