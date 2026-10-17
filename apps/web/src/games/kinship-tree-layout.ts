import { getAnimal, getTaxon, type KinshipPlayState, type TaxonRank } from '@encore/game-kinship';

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
  depth: number;
  width: number;
  height: number;
  subtreeBreadth: number;
  x: number;
  y: number;
  /** Off the shared path: descendants are hidden so the branch stays in frame. */
  collapsed?: boolean | undefined;
  collapsedCount?: number | undefined;
}

export interface TreeFrame {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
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
const LEVEL_PITCH_V = 104;
const LEVEL_PITCH_H = 210;
const CANVAS_PADDING = 48;

/**
 * Builds a simplified phylogenetic cladogram tree where:
 * 1. Only actual divergence taxa (shared groups of given guesses) and the root are shown on the spine.
 * 2. Intermediate single-child taxa between the root and deepest revealed shared group are omitted.
 * 3. Each guessed species connects directly to its most recent shared family/group.
 * 4. The mystery animal (target) hangs off the deepest revealed shared group.
 */
export function buildKinshipTree(state: KinshipPlayState): KinshipTreeNode | null {
  const target = getAnimal(state.puzzle.targetId);

  // 1. Spine candidates: only non-species taxa along the target animal's lineage
  const candidateSpineIds = target.lineage.filter((id) => id !== target.id);
  if (candidateSpineIds.length === 0) return null;

  const rootTaxonId = candidateSpineIds[0]!;

  // 2. Collect divergence taxa IDs from guesses, hints, and root
  const divergenceTaxaIds = new Set<string>();
  divergenceTaxaIds.add(rootTaxonId);

  for (const guess of state.guesses) {
    if (guess.animalId !== target.id) {
      divergenceTaxaIds.add(guess.sharedTaxonId);
    }
  }

  for (const hintId of state.hints) {
    divergenceTaxaIds.add(hintId);
  }

  // Filter candidate spine down to ONLY the kept divergence taxa, preserving biological order
  const keptSpineIds = candidateSpineIds.filter((id) => divergenceTaxaIds.has(id));
  const deepestSpineId = keptSpineIds[keptSpineIds.length - 1]!;

  // 3. Map guesses for fast lookup (1-based index)
  const guessMap = new Map<string, number>();
  state.guesses.forEach((g, idx) => {
    if (!guessMap.has(g.animalId)) {
      guessMap.set(g.animalId, idx + 1);
    }
  });

  const nodeMap = new Map<string, KinshipTreeNode>();

  // 4. Create nodes for the shared spine
  for (let i = 0; i < keptSpineIds.length; i++) {
    const taxonId = keptSpineIds[i]!;
    const taxon = getTaxon(taxonId);
    const parentId = i > 0 ? keptSpineIds[i - 1]! : null;

    const rankIdx = RANK_ORDER.indexOf(taxon.rank);
    const w = CARD_WIDTH_TAXON;
    const h = CARD_HEIGHT_TAXON;

    nodeMap.set(taxonId, {
      id: taxonId,
      name: taxon.name,
      rank: taxon.rank,
      shared: true,
      guessed: false,
      isMystery: false,
      isTarget: false,
      parentId,
      children: [],
      rankIndex: rankIdx >= 0 ? rankIdx : 0,
      depth: i,
      width: w,
      height: h,
      subtreeBreadth: 0,
      x: 0,
      y: 0,
    });
  }

  // 5. Create nodes for guessed species (excluding target animal if won)
  for (const guess of state.guesses) {
    if (guess.animalId === target.id) continue;
    if (nodeMap.has(guess.animalId)) continue;

    const animal = getAnimal(guess.animalId);
    const parentId = guess.sharedTaxonId;

    const rankIdx = RANK_ORDER.indexOf('species');
    const w = CARD_WIDTH_SPECIES;
    const h = CARD_HEIGHT_SPECIES;

    nodeMap.set(animal.id, {
      id: animal.id,
      name: animal.name,
      commonName: animal.name,
      scientificName: animal.scientificName,
      rank: 'species',
      shared: false,
      guessed: true,
      isMystery: false,
      isTarget: false,
      guessIndex: guessMap.get(animal.id),
      parentId,
      children: [],
      rankIndex: rankIdx,
      depth: 0,
      width: w,
      height: h,
      subtreeBreadth: 0,
      x: 0,
      y: 0,
    });
  }

  // 6. Handle mystery animal / revealed target answer
  if (state.status === 'playing') {
    const parentNode = nodeMap.get(deepestSpineId);
    const parentRankIdx = parentNode ? RANK_ORDER.indexOf(parentNode.rank as TaxonRank) : 0;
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
      parentId: deepestSpineId,
      children: [],
      rankIndex: mysteryRankIdx,
      depth: 0,
      width: CARD_WIDTH_SPECIES,
      height: CARD_HEIGHT_SPECIES,
      subtreeBreadth: 0,
      x: 0,
      y: 0,
    };
    nodeMap.set('__mystery__', mysteryNode);
  } else {
    // Game is over (won, lost, or gave up): reveal target animal card hanging off deepest spine group
    const rankIdx = RANK_ORDER.indexOf('species');
    const isGuessed = guessMap.has(target.id);
    const targetNode: KinshipTreeNode = {
      id: target.id,
      name: target.name,
      commonName: target.name,
      scientificName: target.scientificName,
      rank: 'species',
      shared: true,
      guessed: isGuessed,
      isMystery: false,
      isTarget: true,
      guessIndex: guessMap.get(target.id),
      parentId: deepestSpineId,
      children: [],
      rankIndex: rankIdx,
      depth: 0,
      width: CARD_WIDTH_SPECIES,
      height: CARD_HEIGHT_SPECIES,
      subtreeBreadth: 0,
      x: 0,
      y: 0,
    };
    nodeMap.set(target.id, targetNode);
  }

  // 7. Link children to parents and assign recursive depth
  const rootId = keptSpineIds[0]!;
  const rootNode = nodeMap.get(rootId) || null;
  if (!rootNode) return null;

  for (const node of nodeMap.values()) {
    if (node.id === rootId) continue;
    if (node.parentId && nodeMap.has(node.parentId)) {
      const parent = nodeMap.get(node.parentId)!;
      parent.children.push(node);
    }
  }

  function finalizeTree(node: KinshipTreeNode, depth: number) {
    node.depth = depth;

    // Sort children: diverged guesses first (by guessIndex), then continuation of spine / target / mystery
    node.children.sort((a, b) => {
      if (a.isMystery && !b.isMystery) return 1;
      if (!a.isMystery && b.isMystery) return -1;
      if (a.isTarget && !b.isTarget) return 1;
      if (!a.isTarget && b.isTarget) return -1;
      if (a.shared && !b.shared) return 1;
      if (!a.shared && b.shared) return -1;
      if (a.guessIndex !== undefined && b.guessIndex !== undefined) {
        return a.guessIndex - b.guessIndex;
      }
      return a.name.localeCompare(b.name);
    });

    for (const child of node.children) {
      finalizeTree(child, depth + 1);
    }
  }

  finalizeTree(rootNode, 0);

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
    const levelCoord = CANVAS_PADDING + node.depth * levelPitch;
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

/** Ids on the path to the latest shared group, plus the mystery or target card. */
export function focusKeepIds(root: KinshipTreeNode, anchorId: string): Set<string> {
  const index = new Map<string, KinshipTreeNode>();
  const walk = (node: KinshipTreeNode) => {
    index.set(node.id, node);
    for (const child of node.children) walk(child);
  };
  walk(root);
  const ids = new Set<string>();
  const addChain = (id: string | null) => {
    const seen = new Set<string>();
    let current = id ? index.get(id) : undefined;
    while (current && !seen.has(current.id)) {
      seen.add(current.id);
      ids.add(current.id);
      current = current.parentId ? index.get(current.parentId) : undefined;
    }
  };
  addChain(anchorId);
  for (const node of index.values()) {
    if (node.isMystery || node.isTarget) addChain(node.id);
  }
  const anchor = index.get(anchorId);
  if (anchor) {
    for (const child of anchor.children) {
      if (child.guessed || child.isMystery || child.isTarget) ids.add(child.id);
    }
  }
  if (ids.size === 0) ids.add(root.id);
  return ids;
}

function cladeHits(node: KinshipTreeNode, keep: ReadonlySet<string>): boolean {
  if (keep.has(node.id)) return true;
  return node.children.some((child) => cladeHits(child, keep));
}

/**
 * Fold guesses that leave the shared path into a single collapsed card
 * when several sit under the same group. One distant leaf stays, without descendants.
 */
export function collapseDistantClades(
  root: KinshipTreeNode,
  keep: ReadonlySet<string>,
): KinshipTreeNode {
  const visit = (node: KinshipTreeNode): KinshipTreeNode => {
    const near: KinshipTreeNode[] = [];
    const far: KinshipTreeNode[] = [];
    for (const child of node.children) {
      if (cladeHits(child, keep)) near.push(visit(child));
      else far.push(child);
    }
    const children = [...near];
    if (far.length >= 2) {
      const sample = far[0]!;
      children.push({
        ...sample,
        id: `${node.id}:distant`,
        name: `${far.length} other branches`,
        commonName: `${far.length} other branches`,
        guessed: false,
        shared: false,
        isMystery: false,
        isTarget: false,
        parentId: node.id,
        children: [],
        collapsed: true,
        collapsedCount: far.length,
        guessIndex: undefined,
      });
    } else if (far.length === 1) {
      const only = far[0]!;
      children.push({
        ...only,
        parentId: node.id,
        children: [],
        collapsed: only.children.length > 0,
        collapsedCount: only.children.length,
      });
    }
    return { ...node, children, collapsed: false, collapsedCount: 0 };
  };
  return visit(root);
}

export function focusFrame(
  nodes: readonly KinshipTreeNode[],
  keep: ReadonlySet<string>,
): TreeFrame | null {
  const picked = nodes.filter((node) => keep.has(node.id));
  if (!picked.length) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const node of picked) {
    minX = Math.min(minX, node.x);
    minY = Math.min(minY, node.y);
    maxX = Math.max(maxX, node.x + node.width);
    maxY = Math.max(maxY, node.y + node.height);
  }
  return { minX, minY, maxX, maxY };
}

/** Camera that fits the shared-branch frame inside the tree viewport. */
export function cameraForFrame(
  viewport: { width: number; height: number },
  frame: TreeFrame,
  maxScale = 1.35,
): { x: number; y: number; scale: number } {
  const pad = 32;
  const frameWidth = Math.max(1, frame.maxX - frame.minX + pad * 2);
  const frameHeight = Math.max(1, frame.maxY - frame.minY + pad * 2);
  const scale = Math.max(
    0.2,
    Math.min(maxScale, viewport.width / frameWidth, viewport.height / frameHeight),
  );
  const centerX = (frame.minX + frame.maxX) / 2;
  const centerY = (frame.minY + frame.maxY) / 2;
  return {
    scale,
    x: viewport.width / 2 - centerX * scale,
    y: viewport.height / 2 - centerY * scale,
  };
}
