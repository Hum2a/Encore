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

  it('condenses tree to most recent shared family for a single guess, pruning intermediate ranks', () => {
    const singleGuessState: KinshipPlayState = {
      puzzle: {
        version: 1,
        taxonomyVersion: 1,
        targetId: '5219404', // Lion
        difficulty: 'easy',
        maxGuesses: 20,
      },
      guesses: [
        {
          animalId: '2435270', // Cheetah (shares Felidae)
          sharedTaxonId: '9703', // Felidae
          correct: false,
        },
      ],
      hints: [],
      status: 'playing',
      gaveUp: false,
    };

    const root = buildKinshipTree(singleGuessState);
    expect(root).not.toBeNull();
    expect(root?.name).toBe('Animalia');

    // Animalia connects directly to Felidae (skips Chordata, Mammalia, Carnivora)
    expect(root?.children).toHaveLength(1);
    const felidae = root!.children[0]!;
    expect(felidae.name).toBe('Felidae');
    expect(felidae.rank).toBe('family');

    // Felidae has Cheetah (guess) and Mystery animal directly as children (skips Acinonyx)
    expect(felidae.children).toHaveLength(2);
    const [cheetah, mystery] = felidae.children;
    expect(cheetah?.name).toBe('Cheetah');
    expect(cheetah?.parentId).toBe('9703');
    expect(cheetah?.guessed).toBe(true);
    expect(cheetah?.guessIndex).toBe(1);

    expect(mystery?.id).toBe('__mystery__');
    expect(mystery?.parentId).toBe('9703');
    expect(mystery?.isMystery).toBe(true);

    // Verify pruned ranks are nowhere in the tree
    const allNodeNames: string[] = [];
    const collect = (n: typeof root) => {
      if (!n) return;
      allNodeNames.push(n.name);
      n.children.forEach(collect);
    };
    collect(root);

    expect(allNodeNames).toEqual(['Animalia', 'Felidae', 'Cheetah', 'Mystery animal']);
    expect(allNodeNames).not.toContain('Chordata');
    expect(allNodeNames).not.toContain('Mammalia');
    expect(allNodeNames).not.toContain('Carnivora');
    expect(allNodeNames).not.toContain('Acinonyx');
  });

  it('supports multiple guesses sharing the same family divergence point', () => {
    const multiFamilyState: KinshipPlayState = {
      puzzle: {
        version: 1,
        taxonomyVersion: 1,
        targetId: '5219404', // Lion
        difficulty: 'easy',
        maxGuesses: 20,
      },
      guesses: [
        {
          animalId: '2435270', // Cheetah (Felidae)
          sharedTaxonId: '9703',
          correct: false,
        },
        {
          animalId: '2435035', // Domestic cat (Felidae)
          sharedTaxonId: '9703',
          correct: false,
        },
      ],
      hints: [],
      status: 'playing',
      gaveUp: false,
    };

    const root = buildKinshipTree(multiFamilyState);
    expect(root?.children).toHaveLength(1);
    const felidae = root!.children[0]!;
    expect(felidae.name).toBe('Felidae');

    // Cheetah, Domestic cat, and Mystery animal all hang directly under Felidae
    expect(felidae.children).toHaveLength(3);
    expect(felidae.children.map((c) => c.name)).toEqual([
      'Cheetah',
      'Domestic cat',
      'Mystery animal',
    ]);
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
    expect(lion?.guessed).toBe(true);
  });

  it('reveals target node with answer status when given up', () => {
    const gaveUpState: KinshipPlayState = {
      puzzle: {
        version: 1,
        taxonomyVersion: 1,
        targetId: '5219404', // Lion
        difficulty: 'easy',
        maxGuesses: 20,
      },
      guesses: [
        {
          animalId: '2435270', // Cheetah (Felidae)
          sharedTaxonId: '9703',
          correct: false,
        },
      ],
      hints: [],
      status: 'lost',
      gaveUp: true,
    };

    const root = buildKinshipTree(gaveUpState);
    expect(root).not.toBeNull();
    const felidae = root!.children[0]!;
    expect(felidae.name).toBe('Felidae');
    expect(felidae.children).toHaveLength(2);
    expect(felidae.children[0]?.name).toBe('Cheetah');
    expect(felidae.children[1]?.name).toBe('Lion');
    expect(felidae.children[1]?.isTarget).toBe(true);
    expect(felidae.children[1]?.guessed).toBe(false);
  });
});

describe('KinshipSvgTree component and modal interaction', () => {
  it('renders taxonomic rank legend and node rank classes', async () => {
    // @ts-expect-error React act flag for jsdom
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = (await import('react-dom/client')).createRoot(container);
    const { KinshipSvgTree } = await import('./kinship-tree');

    const React = await import('react');
    await React.act(async () => {
      root.render(React.createElement(KinshipSvgTree, { state: mockState }));
    });

    // 1. Check taxonomic rank legend
    const legend = container.querySelector('.kinship-tree-legend');
    expect(legend).not.toBeNull();
    const legendItems = container.querySelectorAll('.kinship-legend-item');
    expect(legendItems.length).toBe(7);

    // 2. Check rank-specific classes on node cards
    const kingdomCard = container.querySelector('.kinship-node-card--rank-kingdom');
    expect(kingdomCard).not.toBeNull();
    const speciesCard = container.querySelector('.kinship-node-card--rank-species');
    expect(speciesCard).not.toBeNull();
    const accentBars = container.querySelectorAll('.kinship-card-accent-bar');
    expect(accentBars.length).toBeGreaterThan(0);

    // 3. Click on a species node to open the detail popup modal
    const tigerNode = Array.from(
      container.querySelectorAll<SVGGElement>('.kinship-tree-node'),
    ).find((n) => n.textContent?.includes('Tiger'));
    expect(tigerNode).toBeDefined();

    await (
      await import('react')
    ).act(async () => {
      tigerNode?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    // Modal should be open
    const modal = container.querySelector('.kinship-detail-sheet');
    expect(modal).not.toBeNull();
    expect(modal?.textContent).toContain('Tiger');
    expect(modal?.textContent).toContain('SPECIES');

    // 4. Click the close button
    const closeBtn = container.querySelector<HTMLButtonElement>('.kinship-detail-close-btn');
    expect(closeBtn).not.toBeNull();

    await (
      await import('react')
    ).act(async () => {
      closeBtn?.click();
    });

    await React.act(async () => {
      root.unmount();
    });
    container.remove();
  });
});
