import { describe, expect, it } from 'vitest';
import { applyMove, initPlay } from './stack-game-module.js';
import { layoutStackTree } from './tree-layout.js';
import { getTechnology } from './taxonomy.js';

function start(targetId = 'nextjs') {
  return initPlay({
    version: 1,
    contentVersion: 1,
    targetId,
    difficulty: getTechnology(targetId).difficulty,
    maxGuesses: 20,
  });
}
describe('Stack relationship tree', () => {
  it('shows only the root and mystery before the first clue', () => {
    expect(layoutStackTree(start()).nodes.map((node) => node.id)).toEqual([
      'software',
      '__mystery__',
    ]);
  });
  it('preserves complete classifications for shared and diverged guesses', () => {
    let state = applyMove(start(), { type: 'guess', technologyId: 'django' }).state;
    state = applyMove(state, { type: 'guess', technologyId: 'gatsby' }).state;
    const model = layoutStackTree(state);
    expect(model.nodes.some((node) => node.id === 'nextjs')).toBe(false);
    expect(model.nodes.find((node) => node.id === 'django')?.parentId).toBe('py-web');
    expect(model.nodes.find((node) => node.id === 'py-web')?.parentId).toBe('python');
    expect(model.nodes.find((node) => node.id === 'gatsby')?.parentId).toBe('react-frameworks');
    expect(model.nodes.find((node) => node.mystery)?.parentId).toBe('react-frameworks');
    expect(model.connectors).toHaveLength(model.nodes.length - 1);
    for (const node of model.nodes) {
      expect(node.x).toBeGreaterThanOrEqual(0);
      expect(node.y + node.height).toBeLessThan(model.height);
      for (const other of model.nodes) {
        if (node.id === other.id || node.y !== other.y) continue;
        expect(node.x + node.width <= other.x || other.x + other.width <= node.x).toBe(true);
      }
    }
  });
  it('places Mocha and Python on their own branches without revealing the answer path', () => {
    let state = start('cargo');
    for (const technologyId of ['pytorch', 'c', 'mocha', 'expo', 'python', 'cpp'])
      state = applyMove(state, { type: 'guess', technologyId }).state;
    const model = layoutStackTree(state);
    for (const technologyId of ['pytorch', 'c', 'mocha', 'expo', 'python', 'cpp']) {
      const lineage = getTechnology(technologyId).lineage;
      lineage.forEach((id, index) => {
        expect(model.nodes.find((node) => node.id === id)?.parentId).toBe(
          lineage[index - 1] ?? null,
        );
      });
    }
    expect(model.nodes.find((node) => node.id === 'mocha')?.parentId).not.toBe(
      model.nodes.find((node) => node.id === 'python')?.parentId,
    );
    expect(model.nodes.some((node) => node.id === 'cargo' || node.id === 'rust')).toBe(false);
    expect(model.nodes.find((node) => node.mystery)?.parentId).toBe('native');
    expect(new Set(model.nodes.map((node) => node.id)).size).toBe(model.nodes.length);
  });
  it('handles answerable ancestors without duplicate or self-linked nodes', () => {
    let state = applyMove(start('react'), { type: 'guess', technologyId: 'nextjs' }).state;
    expect(layoutStackTree(state).nodes.filter((node) => node.id === 'react')).toHaveLength(1);
    state = applyMove(state, { type: 'guess', technologyId: 'react' }).state;
    const model = layoutStackTree(state);
    expect(model.nodes.some((node) => node.mystery)).toBe(false);
    expect(model.nodes.find((node) => node.target)?.id).toBe('react');
    expect(new Set(model.nodes.map((node) => node.id)).size).toBe(model.nodes.length);
    expect(model.nodes.every((node) => node.parentId !== node.id)).toBe(true);
  });
  it('reveals a lost target and supports many cross-ecosystem guesses without overlaps', () => {
    let state = start();
    for (const technologyId of ['python', 'java', 'gcc', 'cargo', 'react', 'gatsby'])
      state = applyMove(state, { type: 'guess', technologyId }).state;
    state = applyMove(state, { type: 'give-up' }).state;
    expect(layoutStackTree(state).nodes.find((node) => node.target)?.id).toBe('nextjs');
    expect(layoutStackTree(state)).toEqual(layoutStackTree(state));
  });
});
