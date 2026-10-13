import {
  getAnimal,
  revealedLineage,
  visibleTree,
  type KinshipPlayState,
  type TaxonRank,
} from '@encore/game-kinship';

export type TreeOrientation = 'vertical' | 'horizontal';

export interface KinshipTreeNode {
  id: string;
  name: string;
  commonName?: string | undefined;
  scientificName?: string | undefined;
  rank: TaxonRank | 'mystery';
  shared: boolean;
  guessed: boolean;
  isMystery: boolean;
  isTarget: boolean;
  guessIndex?: number | undefined;
  parentId: string | null;
  children: KinshipTreeNode[];
  rankIndex: number;
  width: number;
  height: number;
  subtreeBreadth: number;
  x: number;
  y: number;
}

export interface TreeConnector {
  id: string;
  path: string;
  type: 'shared' | 'diverged' | 'mystery';
  startX: number;
  startY: number;
  endX: number;
  endY: number;
}

export const RANK_ORDER: readonly TaxonRank[] = [
  'kingdom',
  'phylum',
  'class',
  'order',
  'family',
  'genus',
  'species',
];

const CARD_WIDTH_TAXON = 164;
const CARD_HEIGHT_TAXON = 52;
const CARD_WIDTH_SPECIES = 180;
const CARD_HEIGHT_SPECIES = 62;

const GAP_BREADTH_V = 28;
const GAP_BREADTH_H = 24;
const LEVEL_PITCH_V = 110;
const LEVEL_PITCH_H = 220;
const CANVAS_PADDING = 48;

/**
 * Builds an n-ary tree of visible taxa plus the mystery animal placeholder.
 */
export function buildKinshipTree(state: KinshipPlayState): KinshipTreeNode | null {
  const nodes = visibleTree(state);
  if (!nodes.length) return null;

  const known = revealedLineage(state);
  const tip = known[known.length - 1];

  // Map guesses for index lookup (1-based)
  const guessMap = new Map<string, number>();
  state.guesses.forEach((g, idx) => {
    if (!guessMap.has(g.animalId)) {
      guessMap.set(g.animalId, idx + 1);
    }
  });

  const nodeMap = new Map<string, KinshipTreeNode>();

  for (const taxon of nodes) {
    const isSpecies = taxon.rank === 'species';
    let commonName: string | undefined;
    let scientificName: string | undefined;
    if (isSpecies) {
      try {
        const animal = getAnimal(taxon.id);
        commonName = animal.name;
        scientificName = animal.scientificName;
      } catch {
        commonName = taxon.name;
      }
    }

    const rankIdx = RANK_ORDER.indexOf(taxon.rank);
    const w = isSpecies ? CARD_WIDTH_SPECIES : CARD_WIDTH_TAXON;
    const h = isSpecies ? CARD_HEIGHT_SPECIES : CARD_HEIGHT_TAXON;

    nodeMap.set(taxon.id, {
      id: taxon.id,
      name: taxon.name,
      commonName,
      scientificName,
      rank: taxon.rank,
      shared: taxon.shared,
      guessed: taxon.guessed,
      isMystery: false,
      isTarget: state.status !== 'playing' && taxon.id === state.puzzle.targetId,
      guessIndex: guessMap.get(taxon.id),
      parentId: taxon.parentId,
      children: [],
      rankIndex: rankIdx >= 0 ? rankIdx : 0,
      width: w,
      height: h,
      subtreeBreadth: 0,
      x: 0,
      y: 0,
    });
  }

  // Add Mystery Animal placeholder if playing
  if (state.status === 'playing' && tip && nodeMap.has(tip)) {
    const parentNode = nodeMap.get(tip)!;
    const parentRankIdx = RANK_ORDER.indexOf(parentNode.rank as TaxonRank);
    const mysteryRankIdx = Math.min(6, parentRankIdx + 1);

    const mysteryNode: KinshipTreeNode = {
      id: '__mystery__',
      name: 'Mystery animal',
      commonName: 'Mystery animal',
      rank: 'species',
      shared: true,
      guessed: false,
      isMystery: true,
      isTarget: false,
      parentId: tip,
      children: [],
      rankIndex: mysteryRankIdx,
      width: CARD_WIDTH_SPECIES,
      height: CARD_HEIGHT_SPECIES,
      subtreeBreadth: 0,
      x: 0,
      y: 0,
    };
    nodeMap.set('__mystery__', mysteryNode);
  }

  // Connect parents and children
  let rootNode: KinshipTreeNode | null = null;
  for (const node of nodeMap.values()) {
    if (node.parentId && nodeMap.has(node.parentId)) {
      const parent = nodeMap.get(node.parentId)!;
      parent.children.push(node);
    } else if (!rootNode) {
      rootNode = node;
    }
  }

  // Sort children so shared/target branch is visually distinguished or central
  for (const node of nodeMap.values()) {
    node.children.sort((a, b) => {
      if (a.shared && !b.shared) return 1;
      if (!a.shared && b.shared) return -1;
      return a.name.localeCompare(b.name);
    });
  }

  return rootNode;
}

/**
 * Computes collision-free coordinates and SVG connector curves.
 */
export function layoutKinshipTree(
  root: KinshipTreeNode | null,
  orientation: TreeOrientation = 'vertical',
): {
  nodes: KinshipTreeNode[];
  connectors: TreeConnector[];
  width: number;
  height: number;
} {
  if (!root) return { nodes: [], connectors: [], width: 0, height: 0 };

  const isVertical = orientation === 'vertical';
  const gapBreadth = isVertical ? GAP_BREADTH_V : GAP_BREADTH_H;
  const levelPitch = isVertical ? LEVEL_PITCH_V : LEVEL_PITCH_H;

  // Pass 1: compute breadth needed for each subtree (post-order)
  function computeBreadth(node: KinshipTreeNode): number {
    const nodeBreadth = isVertical ? node.width : node.height;
    if (!node.children.length) {
      node.subtreeBreadth = nodeBreadth;
      return node.subtreeBreadth;
    }

    let totalChildBreadth = 0;
    node.children.forEach((child, i) => {
      totalChildBreadth += computeBreadth(child);
      if (i > 0) totalChildBreadth += gapBreadth;
    });

    node.subtreeBreadth = Math.max(nodeBreadth, totalChildBreadth);
    return node.subtreeBreadth;
  }

  computeBreadth(root);

  const flatNodes: KinshipTreeNode[] = [];
  const connectors: TreeConnector[] = [];

  // Pass 2: assign positions (pre-order)
  function assignCoordinates(
    node: KinshipTreeNode,
    startBreadth: number,
    allocatedBreadth: number,
  ) {
    const levelCoord = CANVAS_PADDING + node.rankIndex * levelPitch;
    const centerBreadth = startBreadth + allocatedBreadth / 2;

    if (isVertical) {
      node.x = centerBreadth - node.width / 2;
      node.y = levelCoord;
    } else {
      node.x = levelCoord;
      node.y = centerBreadth - node.height / 2;
    }

    flatNodes.push(node);

    if (!node.children.length) return;

    let totalNeeded = 0;
    node.children.forEach((child, i) => {
      totalNeeded += child.subtreeBreadth;
      if (i > 0) totalNeeded += gapBreadth;
    });

    let currentStart = startBreadth + (allocatedBreadth - totalNeeded) / 2;
    for (const child of node.children) {
      assignCoordinates(child, currentStart, child.subtreeBreadth);

      // Create connector from node to child
      let startX: number;
      let startY: number;
      let endX: number;
      let endY: number;
      let pathString: string;

      if (isVertical) {
        startX = node.x + node.width / 2;
        startY = node.y + node.height;
        endX = child.x + child.width / 2;
        endY = child.y;
        const midY = (startY + endY) / 2;
        pathString = `M ${startX} ${startY} C ${startX} ${midY}, ${endX} ${midY}, ${endX} ${endY}`;
      } else {
        startX = node.x + node.width;
        startY = node.y + node.height / 2;
        endX = child.x;
        endY = child.y + child.height / 2;
        const midX = (startX + endX) / 2;
        pathString = `M ${startX} ${startY} C ${midX} ${startY}, ${midX} ${endY}, ${endX} ${endY}`;
      }

      const connectorType: TreeConnector['type'] = child.isMystery
        ? 'mystery'
        : child.shared && node.shared
          ? 'shared'
          : 'diverged';

      connectors.push({
        id: `${node.id}->${child.id}`,
        path: pathString,
        type: connectorType,
        startX,
        startY,
        endX,
        endY,
      });

      currentStart += child.subtreeBreadth + gapBreadth;
    }
  }

  assignCoordinates(root, CANVAS_PADDING, root.subtreeBreadth);

  // Compute bounding box
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const n of flatNodes) {
    if (n.x < minX) minX = n.x;
    if (n.y < minY) minY = n.y;
    if (n.x + n.width > maxX) maxX = n.x + n.width;
    if (n.y + n.height > maxY) maxY = n.y + n.height;
  }

  const width = Math.max(300, maxX + CANVAS_PADDING);
  const height = Math.max(300, maxY + CANVAS_PADDING);

  return { nodes: flatNodes, connectors, width, height };
}
