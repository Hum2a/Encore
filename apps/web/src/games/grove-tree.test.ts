import { describe, expect, it } from 'vitest';
import type { GrovePlayState } from '@encore/game-grove';
import { buildGroveTree, layoutGroveTree } from './grove-tree-layout';

const mockState: GrovePlayState = {
  puzzle: {
    version: 1,
    taxonomyVersion: 1,
    targetId: '2930137', // Tomato
    difficulty: 'easy',
    maxGuesses: 20,
  },
  guesses: [
    {
      plantId: '2930262', // Potato (shares Solanum)
      sharedTaxonId: '2928997', // Solanum genus
      correct: false,
    },
    {
      plantId: '5285637', // Scots pine (shares Tracheophyta)
      sharedTaxonId: '7707728', // Tracheophyta phylum
      correct: false,
    },
  ],
  hints: [],
  status: 'playing',
  gaveUp: false,
};

describe('grove-tree layout and construction', () => {
  it('builds a hierarchical tree from play state with a mystery plant node', () => {
    const root = buildGroveTree(mockState);
    expect(root).not.toBeNull();
    expect(root?.name).toBe('Plantae');
    expect(root?.rank).toBe('kingdom');
    expect(root?.shared).toBe(true);

    // Should include Panthera, Tiger, and the mystery plant attached to Panthera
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
    expect(mystery?.parentId).toBe('2928997'); // Solanum

    const potato = findNode('2930262', root);
    expect(potato).not.toBeNull();
    expect(potato?.commonName).toBe('Potato');
    expect(potato?.scientificName).toBe('Solanum tuberosum');
    expect(potato?.guessed).toBe(true);
    expect(potato?.guessIndex).toBe(1);
  });

  it('computes collision-free layout coordinates in vertical mode', () => {
    const root = buildGroveTree(mockState);
    const layout = layoutGroveTree(root, 'vertical');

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
    const root = buildGroveTree(mockState);
    const layout = layoutGroveTree(root, 'horizontal');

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
    const singleGuessState: GrovePlayState = {
      puzzle: {
        version: 1,
        taxonomyVersion: 1,
        targetId: '2930137', // Tomato
        difficulty: 'easy',
        maxGuesses: 20,
      },
      guesses: [
        {
          plantId: '2928774', // Tobacco (shares Solanaceae)
          sharedTaxonId: '7717', // Solanaceae
          correct: false,
        },
      ],
      hints: [],
      status: 'playing',
      gaveUp: false,
    };

    const root = buildGroveTree(singleGuessState);
    expect(root).not.toBeNull();
    expect(root?.name).toBe('Plantae');

    expect(root?.children).toHaveLength(1);
    const family = root!.children[0]!;
    expect(family.name).toBe('Solanaceae');
    expect(family.rank).toBe('family');

    expect(family.children).toHaveLength(2);
    const [tobacco, mystery] = family.children;
    expect(tobacco?.name).toBe('Tobacco');
    expect(tobacco?.parentId).toBe('7717');
    expect(tobacco?.guessed).toBe(true);
    expect(tobacco?.guessIndex).toBe(1);

    expect(mystery?.id).toBe('__mystery__');
    expect(mystery?.parentId).toBe('7717');
    expect(mystery?.isMystery).toBe(true);

    // Verify pruned ranks are nowhere in the tree
    const allNodeNames: string[] = [];
    const collect = (n: typeof root) => {
      if (!n) return;
      allNodeNames.push(n.name);
      n.children.forEach(collect);
    };
    collect(root);

    expect(allNodeNames).toEqual(['Plantae', 'Solanaceae', 'Tobacco', 'Mystery plant']);
    expect(allNodeNames).not.toContain('Tracheophyta');
    expect(allNodeNames).not.toContain('Magnoliopsida');
    expect(allNodeNames).not.toContain('Solanales');
    expect(allNodeNames).not.toContain('Nicotiana');
  });

  it('supports multiple guesses sharing the same family divergence point', () => {
    const multiFamilyState: GrovePlayState = {
      puzzle: {
        version: 1,
        taxonomyVersion: 1,
        targetId: '2930137', // Tomato
        difficulty: 'easy',
        maxGuesses: 20,
      },
      guesses: [
        {
          plantId: '2932944', // Bell pepper (Solanaceae)
          sharedTaxonId: '7717',
          correct: false,
        },
        {
          plantId: '2928774', // Tobacco (Solanaceae)
          sharedTaxonId: '7717',
          correct: false,
        },
      ],
      hints: [],
      status: 'playing',
      gaveUp: false,
    };

    const root = buildGroveTree(multiFamilyState);
    expect(root?.children).toHaveLength(1);
    const family = root!.children[0]!;
    expect(family.name).toBe('Solanaceae');

    expect(family.children).toHaveLength(3);
    expect(family.children.map((c) => c.name)).toEqual([
      'Bell pepper',
      'Tobacco',
      'Mystery plant',
    ]);
  });

  it('reveals target node when puzzle is won or ended', () => {
    const wonState: GrovePlayState = {
      ...mockState,
      status: 'won',
      guesses: [
        ...mockState.guesses,
        {
          plantId: '2930137', // Tomato
          sharedTaxonId: '2930137',
          correct: true,
        },
      ],
    };

    const root = buildGroveTree(wonState);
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

    const tomato = findNode('2930137', root);
    expect(tomato).not.toBeNull();
    expect(tomato?.isTarget).toBe(true);
    expect(tomato?.commonName).toBe('Tomato');
    expect(tomato?.guessed).toBe(true);
  });

  it('reveals target node with answer status when given up', () => {
    const gaveUpState: GrovePlayState = {
      puzzle: {
        version: 1,
        taxonomyVersion: 1,
        targetId: '2930137', // Tomato
        difficulty: 'easy',
        maxGuesses: 20,
      },
      guesses: [
        {
          plantId: '2928774', // Tobacco (Solanaceae)
          sharedTaxonId: '7717',
          correct: false,
        },
      ],
      hints: [],
      status: 'lost',
      gaveUp: true,
    };

    const root = buildGroveTree(gaveUpState);
    expect(root).not.toBeNull();
    const family = root!.children[0]!;
    expect(family.name).toBe('Solanaceae');
    expect(family.children).toHaveLength(2);
    expect(family.children[0]?.name).toBe('Tobacco');
    expect(family.children[1]?.name).toBe('Tomato');
    expect(family.children[1]?.isTarget).toBe(true);
    expect(family.children[1]?.guessed).toBe(false);
  });
});

describe('GroveSvgTree component and modal interaction', () => {
  it('renders taxonomic rank legend and node rank classes', async () => {
    // @ts-expect-error React act flag for jsdom
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = (await import('react-dom/client')).createRoot(container);
    const { GroveSvgTree } = await import('./grove-tree');

    const React = await import('react');
    await React.act(async () => {
      root.render(React.createElement(GroveSvgTree, { state: mockState }));
    });

    // 1. Check taxonomic rank legend
    const legend = container.querySelector('.grove-tree-legend');
    expect(legend).not.toBeNull();
    const legendItems = container.querySelectorAll('.grove-legend-item');
    expect(legendItems.length).toBe(7);

    // 2. Check rank-specific classes on node cards
    const kingdomCard = container.querySelector('.grove-node-card--rank-kingdom');
    expect(kingdomCard).not.toBeNull();
    const speciesCard = container.querySelector('.grove-node-card--rank-species');
    expect(speciesCard).not.toBeNull();
    const accentBars = container.querySelectorAll('.grove-card-accent-bar');
    expect(accentBars.length).toBeGreaterThan(0);

    // 3. Click on a species node to open the detail popup modal
    const tigerNode = Array.from(
      container.querySelectorAll<SVGGElement>('.grove-tree-node'),
    ).find((n) => n.textContent?.includes('Potato'));
    expect(tigerNode).toBeDefined();

    await (
      await import('react')
    ).act(async () => {
      tigerNode?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    // Modal should be open
    const modal = container.querySelector('.grove-detail-sheet');
    expect(modal).not.toBeNull();
    expect(modal?.textContent).toContain('Potato');
    expect(modal?.textContent).toContain('SPECIES');

    // 4. Click the close button
    const closeBtn = container.querySelector<HTMLButtonElement>('.grove-detail-close-btn');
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
