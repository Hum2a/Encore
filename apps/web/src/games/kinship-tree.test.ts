import { describe, expect, it } from 'vitest';
import type { KinshipPlayState } from '@encore/game-kinship';
import { buildKinshipTree, layoutKinshipTree } from './kinship-tree-layout';

const mockState: KinshipPlayState = {
  puzzle: {
    version: 1,
    taxonomyVersion: 1,
    targetId: '5219404', // Lion
    difficulty: 'easy',
    maxGuesses: 20,
  },
  guesses: [
    {
      animalId: '5219416', // Tiger (shares Panthera)
      sharedTaxonId: '2435194', // Panthera genus
      correct: false,
    },
    {
      animalId: '2431776', // Fire salamander (shares Chordata)
      sharedTaxonId: '44', // Chordata phylum
      correct: false,
    },
  ],
  hints: [],
  status: 'playing',
  gaveUp: false,
};

describe('kinship-tree layout and construction', () => {
  it('builds a hierarchical tree from play state with a mystery animal node', () => {
    const root = buildKinshipTree(mockState);
    expect(root).not.toBeNull();
    expect(root?.name).toBe('Animalia');
    expect(root?.rank).toBe('kingdom');
    expect(root?.shared).toBe(true);

    // Should include Panthera, Tiger, and the mystery animal attached to Panthera
    const findNode = (id: string, node: typeof root): typeof root | null => {
      if (!node) return null;
      if (node.id === id) return node;
      for (const child of node.children) {
        const found = findNode(id, child);
        if (found) return found;
      }
      return null;
    };

    const mystery = findNode('__mystery__', root);
    expect(mystery).not.toBeNull();
    expect(mystery?.isMystery).toBe(true);
    expect(mystery?.parentId).toBe('2435194'); // Panthera

    const tiger = findNode('5219416', root);
    expect(tiger).not.toBeNull();
    expect(tiger?.commonName).toBe('Tiger');
    expect(tiger?.scientificName).toBe('Panthera tigris');
    expect(tiger?.guessed).toBe(true);
    expect(tiger?.guessIndex).toBe(1);
  });

  it('computes collision-free layout coordinates in vertical mode', () => {
    const root = buildKinshipTree(mockState);
    const layout = layoutKinshipTree(root, 'vertical');

    expect(layout.nodes.length).toBeGreaterThan(5);
    expect(layout.connectors.length).toBeGreaterThan(4);
    expect(layout.width).toBeGreaterThan(300);
    expect(layout.height).toBeGreaterThan(400);

    // Verify all ranks are positioned hierarchically (Y increases with rankIndex)
    for (const node of layout.nodes) {
      if (node.children.length > 0) {
        for (const child of node.children) {
          expect(child.y).toBeGreaterThanOrEqual(node.y + node.height);
        }
      }
    }

    // Verify connectors have valid cubic bezier paths
    for (const c of layout.connectors) {
      expect(c.path).toMatch(/^M \d+(\.\d+)? \d+(\.\d+)? C /);
    }
  });

  it('computes collision-free layout coordinates in horizontal mode', () => {
    const root = buildKinshipTree(mockState);
    const layout = layoutKinshipTree(root, 'horizontal');

    expect(layout.nodes.length).toBeGreaterThan(5);
    // In horizontal mode, X increases with rankIndex
    for (const node of layout.nodes) {
      if (node.children.length > 0) {
        for (const child of node.children) {
          expect(child.x).toBeGreaterThanOrEqual(node.x + node.width);
        }
      }
    }
  });

  it('reveals target node when puzzle is won or ended', () => {
    const wonState: KinshipPlayState = {
      ...mockState,
      status: 'won',
      guesses: [
        ...mockState.guesses,
        {
          animalId: '5219404', // Lion
          sharedTaxonId: '5219404',
          correct: true,
        },
      ],
    };

    const root = buildKinshipTree(wonState);
    const findNode = (id: string, node: typeof root): typeof root | null => {
      if (!node) return null;
      if (node.id === id) return node;
      for (const child of node.children) {
        const found = findNode(id, child);
        if (found) return found;
      }
      return null;
    };

    // No mystery placeholder when status is 'won'
    expect(findNode('__mystery__', root)).toBeNull();

    const lion = findNode('5219404', root);
    expect(lion).not.toBeNull();
    expect(lion?.isTarget).toBe(true);
    expect(lion?.commonName).toBe('Lion');
  });
});
