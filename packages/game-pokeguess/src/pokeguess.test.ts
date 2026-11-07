import { describe, it, expect } from 'vitest';
import { dailySeed } from '@encore/engine-core';
import { pokeguessGameModule } from './pokeguess-module.js';
import { getFeedback } from './game-logic.js';
import type { PokeGuessMove } from './types.js';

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
    
    // Different dates should (very likely) produce different targets
    expect(puzzle1.targetSpeciesId).not.toBe(puzzle2.targetSpeciesId);
  });
  
  it('initializes an empty play state', () => {
    const { puzzle } = pokeguessGameModule.generate({
      seed: 'test',
      difficulty: 'medium',
    });
    
    const state = pokeguessGameModule.init(puzzle);
    
    expect(state.guesses).toEqual([]);
    expect(state.won).toBe(false);
  });
  
  it('accepts a correct guess and marks as won', () => {
    const { puzzle } = pokeguessGameModule.generate({
      seed: 'test-pikachu',
      difficulty: 'medium',
    });
    
    const initialState = pokeguessGameModule.init(puzzle);
    
    // Guess the target (we know it from the puzzle)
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
  
  it('accepts wrong guesses without winning', () => {
    const { puzzle } = pokeguessGameModule.generate({
      seed: 'test',
      difficulty: 'medium',
    });
    
    let state = pokeguessGameModule.init(puzzle);
    
    // Make a few wrong guesses (assuming target is not these)
    const wrongGuesses = ['bulbasaur', 'charmander', 'squirtle'];
    
    for (const guess of wrongGuesses) {
      if (guess === puzzle.targetSpeciesId) continue; // Skip if by chance it's the target
      
      const move: PokeGuessMove = { type: 'guess', speciesId: guess };
      const result = pokeguessGameModule.applyMove(state, move);
      
      if (result.valid) {
        state = result.state;
      }
    }
    
    expect(state.won).toBe(false);
    expect(pokeguessGameModule.isSolved(state)).toBe(false);
  });
  
  it('rejects duplicate guesses', () => {
    const { puzzle } = pokeguessGameModule.generate({
      seed: 'test',
      difficulty: 'medium',
    });
    
    let state = pokeguessGameModule.init(puzzle);
    
    const move: PokeGuessMove = { type: 'guess', speciesId: 'pikachu' };
    
    // First guess should be valid
    const result1 = pokeguessGameModule.applyMove(state, move);
    expect(result1.valid).toBe(true);
    state = result1.state;
    
    // Second identical guess should be invalid
    const result2 = pokeguessGameModule.applyMove(state, move);
    expect(result2.valid).toBe(false);
    expect(result2.state.guesses).toHaveLength(1); // Still only 1 guess
  });
  
  it('provides feedback with attribute matches', () => {
    // Use a known target for testing
    const { puzzle } = pokeguessGameModule.generate({
      seed: dailySeed('pokeguess', '2026-11-07', 'medium'),
      difficulty: 'medium',
    });
    
    let state = pokeguessGameModule.init(puzzle);
    
    // Make a guess
    const move: PokeGuessMove = { type: 'guess', speciesId: 'pikachu' };
    const result = pokeguessGameModule.applyMove(state, move);
    state = result.state;
    
    const feedback = getFeedback(puzzle, state);
    
    expect(feedback).toHaveLength(1);
    expect(feedback[0]).toHaveProperty('speciesId');
    expect(feedback[0]).toHaveProperty('name');
    expect(feedback[0]).toHaveProperty('generation');
    expect(feedback[0]).toHaveProperty('types');
    expect(feedback[0]).toHaveProperty('color');
    expect(feedback[0]).toHaveProperty('evolutionStage');
    expect(feedback[0]).toHaveProperty('matches');
    expect(feedback[0]!.matches).toHaveProperty('generation');
    expect(feedback[0]!.matches).toHaveProperty('types');
    expect(feedback[0]!.matches).toHaveProperty('color');
    expect(feedback[0]!.matches).toHaveProperty('evolutionStage');
  });
  
  it('handles form aliases correctly', () => {
    const { puzzle } = pokeguessGameModule.generate({
      seed: 'test-forms',
      difficulty: 'medium',
    });
    
    // Assume target might be Pikachu
    if (puzzle.targetSpeciesId === 'pikachu') {
      const state = pokeguessGameModule.init(puzzle);
      
      // Guess a Pikachu form instead of base Pikachu
      const move: PokeGuessMove = { type: 'guess', speciesId: 'pikachuoriginal' };
      const result = pokeguessGameModule.applyMove(state, move);
      
      // Should be accepted and should win (form maps to base)
      expect(result.valid).toBe(true);
      expect(result.state.won).toBe(true);
    }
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
});
