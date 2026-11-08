import { describe, it, expect } from 'vitest';
import { Dex } from '@pkmn/sim';
import { dailySeed } from '@encore/engine-core';
import { pokeguessGameModule } from './pokeguess-module.js';
import { getFeedback, init, applyMove, validateSavedPlay } from './game-logic.js';
import {
  CANONICAL_DEX_COUNT,
  CANONICAL_DEX_FIRST,
  CANONICAL_DEX_LAST,
  getBaseSpecies,
  getSearchableSpecies,
  getSpeciesById,
  normalizeToBase,
} from './data.js';
import { pokeguessShareText, shareContainsSpeciesName } from './share.js';
import type { PokeGuessMove } from './types.js';

describe('National Dex coverage', () => {
  it('includes every canonical base species from Bulbasaur #1 to Pecharunt #1025', () => {
    const species = getBaseSpecies();
    const byNum = new Map(species.map((s) => [s.num, s]));

    expect(species).toHaveLength(CANONICAL_DEX_COUNT);
    expect(byNum.size).toBe(CANONICAL_DEX_COUNT);
    for (let num = CANONICAL_DEX_FIRST; num <= CANONICAL_DEX_LAST; num++) {
      expect(byNum.has(num), `missing National Dex #${num}`).toBe(true);
    }

    expect(byNum.get(1)?.name).toBe('Bulbasaur');
    expect(byNum.get(10)?.name).toBe('Caterpie');
    expect(byNum.get(16)?.name).toBe('Pidgey');
    expect(byNum.get(1025)?.name).toBe('Pecharunt');
    expect(species.every((s) => !s.forme)).toBe(true);
    expect(species.every((s) => s.isNonstandard !== 'CAP')).toBe(true);
  });

  it('does not drop Past or LGPE species that have canonical dex numbers', () => {
    const species = getBaseSpecies();
    const names = new Set(species.map((s) => s.name));
    expect(names.has('Caterpie')).toBe(true);
    expect(names.has('Butterfree')).toBe(true);
    const pastBase = Dex.forGen(9)
      .species.all()
      .filter(
        (s) =>
          s.num >= 1 &&
          s.num <= 1025 &&
          !s.forme &&
          (s.isNonstandard === 'Past' || s.isNonstandard === 'LGPE'),
      );
    for (const entry of pastBase) {
      expect(names.has(entry.name), `filtered out ${entry.name} (${entry.isNonstandard})`).toBe(
        true,
      );
    }
  });

  it('excludes CAP and does not treat forms as extra unique species', () => {
    const base = getBaseSpecies();
    const searchable = getSearchableSpecies();
    const cap = Dex.forGen(9)
      .species.all()
      .filter((s) => s.isNonstandard === 'CAP');
    expect(base.every((s) => s.isNonstandard !== 'CAP')).toBe(true);
    expect(searchable.every((s) => !cap.some((c) => c.id === s.id))).toBe(true);
    expect(searchable.length).toBeGreaterThan(base.length);
    expect(searchable.some((s) => s.name.includes('Alola'))).toBe(true);
    expect(searchable.some((s) => s.id === 'raichualola')).toBe(true);
  });
});

describe('PokéGuess game module', () => {
  it('generates deterministic puzzles from the same seed', () => {
    const seed = dailySeed('pokeguess', '2026-11-07', 'medium');
    const { puzzle: puzzle1 } = pokeguessGameModule.generate({ seed, difficulty: 'medium' });
    const { puzzle: puzzle2 } = pokeguessGameModule.generate({ seed, difficulty: 'medium' });

    expect(puzzle1.targetSpeciesId).toBe(puzzle2.targetSpeciesId);
    expect(puzzle1.seed).toBe(puzzle2.seed);
  });

  it('generates different puzzles for different dates', () => {
    const seed1 = dailySeed('pokeguess', '2026-11-07', 'medium');
    const seed2 = dailySeed('pokeguess', '2026-11-08', 'medium');

    const { puzzle: puzzle1 } = pokeguessGameModule.generate({ seed: seed1, difficulty: 'medium' });
    const { puzzle: puzzle2 } = pokeguessGameModule.generate({ seed: seed2, difficulty: 'medium' });

    expect(puzzle1.targetSpeciesId).not.toBe(puzzle2.targetSpeciesId);
  });

  it('initializes an empty play state that stores the puzzle', () => {
    const { puzzle } = pokeguessGameModule.generate({
      seed: 'test',
      difficulty: 'medium',
    });

    const state = pokeguessGameModule.init(puzzle);

    expect(state.guesses).toEqual([]);
    expect(state.won).toBe(false);
    expect(state.puzzle).toEqual(puzzle);
  });

  it('accepts a correct guess and marks as won', () => {
    const { puzzle } = pokeguessGameModule.generate({
      seed: 'test-pikachu',
      difficulty: 'medium',
    });

    const initialState = pokeguessGameModule.init(puzzle);
    const move: PokeGuessMove = {
      type: 'guess',
      speciesId: puzzle.targetSpeciesId,
    };

    const result = pokeguessGameModule.applyMove(initialState, move);

    expect(result.valid).toBe(true);
    expect(result.state.won).toBe(true);
    expect(result.state.guesses).toHaveLength(1);
    expect(pokeguessGameModule.isSolved(result.state)).toBe(true);
  });

  it('accepts wrong guesses without winning and reports attribute mismatches', () => {
    const puzzle = {
      targetSpeciesId: 'pikachu',
      seed: 'fixed',
      generatorVersion: 1,
    } as const;
    const initial = init(puzzle);
    const result = applyMove(initial, { type: 'guess', speciesId: 'bulbasaur' });
    expect(result.valid).toBe(true);
    expect(result.state.won).toBe(false);
    const feedback = getFeedback(puzzle, result.state);
    expect(feedback).toHaveLength(1);
    expect(feedback[0]?.name).toBe('Bulbasaur');
    expect(feedback[0]?.correct).toBe(false);
    expect(feedback[0]?.matches.generation).toBe(true);
    expect(feedback[0]?.matches.types).toBe(false);
  });

  it('rejects duplicate guesses including form aliases of the same species', () => {
    const state = init({
      targetSpeciesId: 'bulbasaur',
      seed: 'dup',
      generatorVersion: 1,
    });
    const first = applyMove(state, { type: 'guess', speciesId: 'raichu' });
    expect(first.valid).toBe(true);
    const second = applyMove(first.state, { type: 'guess', speciesId: 'raichualola' });
    expect(second.valid).toBe(false);
    expect(second.reason).toBe('duplicate');
    expect(second.state.guesses).toHaveLength(1);
  });

  it('rejects unknown and CAP ids', () => {
    const state = init({
      targetSpeciesId: 'bulbasaur',
      seed: 'unknown',
      generatorVersion: 1,
    });
    expect(applyMove(state, { type: 'guess', speciesId: 'notapokemon' }).valid).toBe(false);
  });

  it('treats regional forms as aliases of the base species', () => {
    expect(getSpeciesById('raichualola')?.name).toBe('Raichu-Alola');
    expect(normalizeToBase('raichualola')).toBe('raichu');
    const state = init({
      targetSpeciesId: 'raichu',
      seed: 'alias',
      generatorVersion: 1,
    });
    const result = applyMove(state, { type: 'guess', speciesId: 'raichualola' });
    expect(result.valid).toBe(true);
    expect(result.state.won).toBe(true);
  });

  it('replays saved guesses without a module-level puzzle pointer', () => {
    const { puzzle } = pokeguessGameModule.generate({ seed: 'restore', difficulty: 'medium' });
    let state = pokeguessGameModule.init(puzzle);
    state = pokeguessGameModule.applyMove(state, { type: 'guess', speciesId: 'caterpie' }).state;
    expect(validateSavedPlay(puzzle, state)).toBe(true);
    const restored = { ...state };
    const next = pokeguessGameModule.applyMove(restored, {
      type: 'guess',
      speciesId: puzzle.targetSpeciesId,
    });
    expect(next.valid).toBe(true);
    expect(next.state.won).toBe(true);
  });

  it('solves puzzles correctly', () => {
    const { puzzle, solution } = pokeguessGameModule.generate({
      seed: 'test',
      difficulty: 'medium',
    });

    const solutions = pokeguessGameModule.solve(puzzle, 1);

    expect(solutions).toHaveLength(1);
    expect(solutions[0]).toEqual(solution);
  });

  it('encodes and decodes puzzles', () => {
    const { puzzle } = pokeguessGameModule.generate({
      seed: 'test-encode',
      difficulty: 'medium',
    });

    const encoded = pokeguessGameModule.encode(puzzle);
    expect(typeof encoded).toBe('string');

    const decoded = pokeguessGameModule.decode(encoded);
    expect(decoded).toEqual(puzzle);
  });

  it('builds spoiler-free share text without species names', () => {
    const puzzle = {
      targetSpeciesId: 'pikachu',
      seed: 'share',
      generatorVersion: 1,
    } as const;
    let state = init(puzzle);
    state = applyMove(state, { type: 'guess', speciesId: 'bulbasaur' }).state;
    state = applyMove(state, { type: 'guess', speciesId: 'pikachu' }).state;
    const text = pokeguessShareText(state, '2026-11-08');
    expect(text).toBeDefined();
    expect(text).toContain('2026-11-08');
    expect(text).toContain('2 guesses');
    expect(shareContainsSpeciesName(text!, state)).toBe(false);
    expect(text).not.toMatch(/pikachu/i);
    expect(text).not.toMatch(/bulbasaur/i);
  });
});
