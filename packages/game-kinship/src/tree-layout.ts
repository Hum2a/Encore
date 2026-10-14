import type { VisibleTaxon } from './types.js';

export interface TreePoint {
  readonly id: string;
  readonly name: string;
  readonly rank: string;
  readonly parentId: string | null;
  readonly shared: boolean;
  readonly guessed: boolean;
  readonly mystery: boolean;
  readonly x: number;
  readonly y: number;
}
export interface TreeLayout {
  readonly nodes: readonly TreePoint[];
  readonly links: readonly {
    readonly id: string;
    readonly from: TreePoint;
    readonly to: TreePoint;
  }[];
  readonly width: number;
  readonly height: number;
}
// Collapse unbranched classifications for a compact branching diagram. This
// renderer model receives revealed nodes only; it cannot inspect the answer.
export function layoutKinshipTree(
  taxa: readonly VisibleTaxon[],
  tipId: string,
  playing: boolean,
): TreeLayout {
  type Node = Omit<TreePoint, 'x' | 'y'>;
  const children = new Map<string | null, VisibleTaxon[]>();
  for (const node of taxa) {
    if (!children.has(node.parentId)) children.set(node.parentId, []);
    children.get(node.parentId)!.push(node);
  }
  const kept = new Set(
    taxa
      .filter(
        (node) =>
          node.parentId === null ||
          node.id === tipId ||
          node.guessed ||
          (children.get(node.id)?.length ?? 0) > 1,
      )
      .map((node) => node.id),
  );
  const byId = new Map(taxa.map((node) => [node.id, node]));
  const nodes: Node[] = taxa
    .filter((node) => kept.has(node.id))
    .map((node) => {
      let parentId = node.parentId;
      const seen = new Set<string>();
      while (parentId && !kept.has(parentId) && !seen.has(parentId)) {
        seen.add(parentId);
        parentId = byId.get(parentId)?.parentId ?? null;
      }
      return { ...node, parentId, mystery: false };
    });
  if (playing)
    nodes.push({
      id: 'mystery',
      name: 'Mystery animal',
      rank: 'unknown',
      parentId: tipId,
      shared: true,
      guessed: false,
      mystery: true,
    });
  const compactChildren = new Map<string | null, Node[]>();
  for (const node of nodes) {
    if (!compactChildren.has(node.parentId)) compactChildren.set(node.parentId, []);
    compactChildren.get(node.parentId)!.push(node);
  }
  // Keep the shared branch on the right and previous guesses in stable source order.
  for (const siblings of compactChildren.values())
    siblings.sort((a, b) => Number(a.shared) - Number(b.shared));
  let leaves = 0;
  let maxDepth = 0;
  const points: TreePoint[] = [];
  function place(node: Node, depth: number): number {
    const descendants = compactChildren.get(node.id) ?? [];
    const positions = descendants.map((child) => place(child, depth + 1));
    const x = positions.length ? (positions[0]! + positions.at(-1)!) / 2 : 100 + leaves++ * 200;
    maxDepth = Math.max(maxDepth, depth);
    points.push({ ...node, x, y: 58 + depth * 134 });
    return x;
  }
  for (const root of compactChildren.get(null) ?? []) place(root, 0);
  const width = Math.max(360, leaves * 200);
  const centered = points.map((point) => ({ ...point, x: point.x + (width - leaves * 200) / 2 }));
  const positions = new Map(centered.map((point) => [point.id, point]));
  return {
    nodes: centered,
    width,
    height: Math.max(350, maxDepth * 134 + 130),
    links: centered.flatMap((to) => {
      const from = to.parentId ? positions.get(to.parentId) : null;
      return from ? [{ id: `${from.id}:${to.id}`, from, to }] : [];
    }),
  };
}
