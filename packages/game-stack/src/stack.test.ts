import { createHash } from 'node:crypto';
import { dailySeed, practiceSeed } from '@encore/engine-core';
import { describe, expect, it } from 'vitest';
import { CONTENT_VERSION, GENERATOR_VERSION, MAX_GUESSES } from './types.js';
import {
  STACK_NODES,
  TECHNOLOGIES,
  STACK_BAND_COUNTS,
  compareTechnologies,
  getTechnology,
  nodeLineage,
  normalizeTechnologyName,
  parseStackCatalogueToken,
  resolveTechnologyName,
  searchTechnologies,
  visibleTree,
} from './taxonomy.js';
import {
  applyMove,
  decode,
  encode,
  initPlay,
  nextHint,
  stackGameModule,
  validatePuzzle,
  validateSavedPlay,
} from './stack-game-module.js';
import { stackShareText } from './share.js';
import type { StackPlayState, StackPuzzle } from './types.js';

const puzzleFor = (targetId: string): StackPuzzle => ({
  version: GENERATOR_VERSION,
  contentVersion: CONTENT_VERSION,
  targetId,
  difficulty: getTechnology(targetId).difficulty,
  maxGuesses: MAX_GUESSES,
});
const guess = (state: StackPlayState, technologyId: string) =>
  applyMove(state, { type: 'guess', technologyId }).state;

describe('frozen software map', () => {
  it('is a single connected, acyclic, unique-id tree with fully attributed targets', () => {
    expect(STACK_NODES.filter((node) => node.parentId === null).map((node) => node.id)).toEqual([
      'software',
    ]);
    expect(new Set(STACK_NODES.map((node) => node.id)).size).toBe(STACK_NODES.length);
    expect(TECHNOLOGIES.length).toBe(286);
    expect(STACK_BAND_COUNTS).toEqual({ easy: 53, medium: 171, hard: 62 });
    for (const node of STACK_NODES) {
      const lineage = nodeLineage(node.id);
      expect(lineage[0]).toBe('software');
      expect(new Set(lineage).size).toBe(lineage.length);
      expect(Object.isFrozen(node)).toBe(true);
      if (node.kind !== 'group') expect(new URL(node.url!).protocol).toBe('https:');
      else expect(TECHNOLOGIES.some((item) => item.lineage.includes(node.id))).toBe(true);
    }
  });
  it('has no ambiguous exact names or aliases, including punctuation-heavy languages', () => {
    for (const item of TECHNOLOGIES)
      for (const name of [item.name, item.id, ...item.aliases])
        expect(resolveTechnologyName(name)?.id, name).toBe(item.id);
    expect(['C', 'C++', 'C#', 'F#'].map((name) => resolveTechnologyName(name)?.id)).toEqual([
      'c',
      'cpp',
      'csharp',
      'fsharp',
    ]);
    expect(normalizeTechnologyName(' LÖVE ')).toBe('love');
    expect(resolveTechnologyName('not a technology')).toBeNull();
  });
  it('ranks exact aliases first and rejects empty or invalid search limits', () => {
    expect(searchTechnologies('Golang')[0]?.id).toBe('go');
    expect(searchTechnologies('C')[0]?.id).toBe('c');
    expect(searchTechnologies('vs code')[0]?.id).toBe('vscode');
    expect(searchTechnologies('react', 1)).toHaveLength(1);
    for (const limit of [0, -1, 1.5, NaN]) expect(searchTechnologies('react', limit)).toEqual([]);
    expect(searchTechnologies('')).toEqual([]);
    expect(searchTechnologies('💻')).toEqual([]);
  });
  it('uses ecosystem parentage for frameworks and shared branches for multi-language tools', () => {
    expect(compareTechnologies('nextjs', 'gatsby').sharedNodeId).toBe('react-frameworks');
    expect(compareTechnologies('django', 'numpy').sharedNodeId).toBe('python');
    expect(compareTechnologies('java', 'kotlin').sharedNodeId).toBe('jvm');
    expect(compareTechnologies('gcc', 'clang').sharedNodeId).toBe('compilers');
    expect(compareTechnologies('python', 'docker').sharedNodeId).toBe('software');
    expect(compareTechnologies('nextjs', 'react')).toEqual({
      technologyId: 'nextjs',
      sharedNodeId: 'react',
      correct: false,
    });
  });
  it('pins the entire content graph and metadata', () => {
    expect(
      createHash('sha256').update(JSON.stringify(STACK_NODES)).digest('hex'),
    ).toMatchSnapshot();
  });
});

describe('daily, catalogue and codecs', () => {
  it('pins deterministic daily outputs in all target tiers', () => {
    expect(
      ['easy', 'medium', 'hard'].map((difficulty) =>
        encode(
          stackGameModule.generate({
            seed: dailySeed('stack', '2026-10-17', difficulty),
            difficulty: difficulty as 'easy',
          }).puzzle,
        ),
      ),
    ).toEqual(['S1|1|easy|20|sqlite', 'S1|1|medium|20|rspec', 'S1|1|hard|20|zio']);
  });
  it('reproduces every target exactly once in the catalogue and round-trips every puzzle', () => {
    const ids = new Set<string>();
    let puzzleId = 0;
    for (const difficulty of ['easy', 'medium', 'hard'] as const) {
      const pool = TECHNOLOGIES.filter((item) => item.difficulty === difficulty);
      for (let index = 0; index < pool.length; index++) {
        const token = `stack-cat-v1-${difficulty}-${String(index).padStart(4, '0')}`;
        const options = { seed: practiceSeed('stack', token), difficulty };
        const result = stackGameModule.generate(options);
        expect(JSON.stringify(result)).toBe(JSON.stringify(stackGameModule.generate(options)));
        expect(result.puzzle.targetId).toBe(pool[index]!.id);
        expect(parseStackCatalogueToken(token)?.puzzleId).toBe(++puzzleId);
        expect(decode(encode(result.puzzle))).toEqual(result.puzzle);
        expect(stackGameModule.solve(result.puzzle, 2)).toEqual([result.solution]);
        expect(stackGameModule.isUnique(result.puzzle)).toBe(true);
        expect(stackGameModule.gradeDifficulty(result.puzzle).band).toBe(difficulty);
        ids.add(result.puzzle.targetId);
      }
    }
    expect(ids.size).toBe(TECHNOLOGIES.length);
  });
  it('rejects unsupported versions, malformed puzzles and invalid reserved catalogue tokens', () => {
    const puzzle = puzzleFor('python');
    for (const value of [
      null,
      {},
      { ...puzzle, version: 2 },
      { ...puzzle, contentVersion: 2 },
      { ...puzzle, maxGuesses: 99 },
      { ...puzzle, targetId: 'software' },
      { ...puzzle, difficulty: 'hard' },
    ]) {
      expect(validatePuzzle(value)).toBe(false);
      expect(stackGameModule.solve(value as StackPuzzle)).toEqual([]);
    }
    expect(stackGameModule.solve(puzzle, 0)).toEqual([]);
    for (const value of [
      'S2|1|easy|20|python',
      'S1|2|easy|20|python',
      'S1|1|hard|20|python',
      'S1|1|easy|20|python|extra',
    ])
      expect(() => decode(value)).toThrow();
    for (const token of [
      'stack-cat-v1-easy-9999',
      'stack-cat-v2-easy-0000',
      'stack-cat-v1-medium-0000',
      'stack-cat-v1-easy-0',
    ])
      expect(() =>
        stackGameModule.generate({ seed: practiceSeed('stack', token), difficulty: 'easy' }),
      ).toThrow();
  });
});

describe('guesses, hints and saved-state integrity', () => {
  it('does not leak unrevealed target branches through the board model', () => {
    let state = initPlay(puzzleFor('nextjs'));
    expect(visibleTree(state).map((node) => node.id)).toEqual(['software']);
    state = guess(state, 'django');
    expect(visibleTree(state).some((node) => node.id === 'react')).toBe(false);
    state = guess(state, 'gatsby');
    expect(visibleTree(state).some((node) => node.id === 'nextjs')).toBe(false);
    expect(visibleTree(state).find((node) => node.id === 'react-frameworks')?.shared).toBe(true);
  });
  it('requires an exact guess even when a descendant reveals the target branch', () => {
    let state = guess(initPlay(puzzleFor('react')), 'nextjs');
    expect(state.status).toBe('playing');
    expect(nextHint(state)).toBeNull();
    state = guess(state, 'react');
    expect(state.status).toBe('won');
    expect(validateSavedPlay(state.puzzle, state)).toBe(true);
  });
  it('ignores unknown and duplicate guesses without using a turn', () => {
    const state = guess(initPlay(puzzleFor('python')), 'java');
    for (const id of ['java', 'software', 'made-up']) {
      const result = applyMove(state, { type: 'guess', technologyId: id });
      expect(result.valid).toBe(false);
      expect(result.state).toBe(state);
    }
  });
  it('allows a final-guess win, locks a twentieth miss, and supports give-up/reset', () => {
    let state = initPlay(puzzleFor('python'));
    for (const item of TECHNOLOGIES.filter((item) => item.id !== 'python').slice(0, 19))
      state = guess(state, item.id);
    expect(guess(state, 'python').status).toBe('won');
    const lost = guess(state, 'gcc');
    expect(lost.status).toBe('lost');
    expect(validateSavedPlay(lost.puzzle, lost)).toBe(true);
    expect(applyMove(lost, { type: 'guess', technologyId: 'python' }).reason).toBe('locked');
    const gaveUp = applyMove(state, { type: 'give-up' }).state;
    expect(gaveUp.gaveUp).toBe(true);
    expect(validateSavedPlay(gaveUp.puzzle, gaveUp)).toBe(true);
    expect(applyMove(gaveUp, { type: 'reset' }).state).toEqual(initPlay(state.puzzle));
  });
  it('reveals only ancestors, skips already-known branches and restores mixed hints/guesses', () => {
    let state = initPlay(puzzleFor('nextjs'));
    state = applyMove(state, { type: 'hint' }).state;
    expect(state.hints).toEqual(['web']);
    state = guess(state, 'react');
    expect(nextHint(state)).toBe('react-frameworks');
    state = applyMove(state, { type: 'hint' }).state;
    expect(nextHint(state)).toBeNull();
    expect(validateSavedPlay(state.puzzle, state)).toBe(true);
    state = guess(state, 'nextjs');
    expect(validateSavedPlay(state.puzzle, state)).toBe(true);
  });
  it('rejects forged feedback, impossible hints, duplicate histories and terminal states', () => {
    const state = guess(initPlay(puzzleFor('nextjs')), 'react');
    const variants = [
      { ...state, status: 'won' },
      { ...state, status: 'lost' },
      { ...state, guesses: [...state.guesses, ...state.guesses] },
      { ...state, guesses: [{ ...state.guesses[0], correct: true }] },
      { ...state, guesses: [{ ...state.guesses[0], sharedNodeId: 'nextjs' }] },
      { ...state, hints: ['software'] },
      { ...state, hints: ['nextjs'] },
      { ...state, hints: ['react-frameworks', 'web'] },
      { ...state, hints: [null] },
      { ...state, puzzle: puzzleFor('django') },
      { ...state, gaveUp: 'yes' },
      { ...state, guesses: [null] },
    ];
    for (const value of variants)
      expect(validateSavedPlay(state.puzzle, value), JSON.stringify(value)).toBe(false);
    expect(validateSavedPlay(null, state)).toBe(false);
    const won = guess(state, 'nextjs');
    expect(validateSavedPlay(won.puzzle, { ...won, gaveUp: true })).toBe(false);
  });
  it('produces spoiler-free shares', () => {
    const state = guess(guess(initPlay(puzzleFor('nextjs')), 'react'), 'nextjs');
    const share = stackShareText(state, '2026-10-17');
    expect(share).toContain('2/20');
    expect(share).toContain('https://encore.casa/stack');
    expect(share).not.toMatch(/Next|React|JavaScript/);
  });
});
