import { getParlanceNode, getLanguage, revealedLineage, visibleTree } from './taxonomy.js';
import type { ParlancePlayState } from './types.js';

export interface ParlanceTreePoint {
  readonly id: string;
  readonly name: string;
  readonly kind: string;
  readonly shared: boolean;
  readonly guessed: boolean;
  readonly mystery: boolean;
  readonly target: boolean;
  readonly guessIndex: number | undefined;
  readonly parentId: string | null;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}
export interface ParlanceTreeLayout {
  readonly nodes: readonly ParlanceTreePoint[];
  readonly connectors: readonly {
    id: string;
    path: string;
    type: 'shared' | 'diverged' | 'mystery';
  }[];
  readonly width: number;
  readonly height: number;
}

// Show complete classifications for guesses and only the revealed answer path.
// An unrevealed answer branch cannot reach the renderer.
export function layoutParlanceTree(state: ParlancePlayState): ParlanceTreeLayout {
  type Node = Omit<ParlanceTreePoint, 'x' | 'y'> & {
    x: number;
    y: number;
    children: Node[];
    breadth: number;
  };
  const known = revealedLineage(state);
  const guesses = new Map(state.guesses.map((guess, index) => [guess.languageId, index + 1]));
  const nodes = new Map<string, Node>();
  for (const node of visibleTree(state)) {
    const { id, parentId, shared } = node;
    const guessIndex = guesses.get(id);
    nodes.set(id, {
      id,
      name: node.name,
      kind: node.kind,
      parentId,
      shared,
      guessed: Boolean(guessIndex),
      guessIndex,
      mystery: false,
      target: state.status !== 'playing' && id === state.puzzle.targetId,
      width: node.kind === 'group' ? 164 : 180,
      height: node.name.length > 25 ? 96 : 72,
      x: 0,
      y: 0,
      children: [],
      breadth: 0,
    });
  }
  if (state.status === 'playing')
    nodes.set('__mystery__', {
      id: '__mystery__',
      name: 'Mystery language',
      kind: 'Mystery language',
      parentId: known.at(-1)!,
      shared: true,
      guessed: false,
      guessIndex: undefined,
      mystery: true,
      target: false,
      width: 180,
      height: 96,
      x: 0,
      y: 0,
      children: [],
      breadth: 0,
    });
  for (const node of nodes.values())
    if (node.parentId) nodes.get(node.parentId)!.children.push(node);
  const root = nodes.get('world-languages')!;
  function measure(node: Node): number {
    node.children.sort(
      (a, b) => Number(a.shared) - Number(b.shared) || (a.guessIndex ?? 99) - (b.guessIndex ?? 99),
    );
    node.breadth = Math.max(
      node.width,
      node.children.reduce((sum, child) => sum + measure(child), 0) +
        Math.max(0, node.children.length - 1) * 28,
    );
    return node.breadth;
  }
  measure(root);
  const flat: ParlanceTreePoint[] = [];
  const connectors: ParlanceTreeLayout['connectors'][number][] = [];
  function place(node: Node, start: number, depth: number) {
    node.x = start + node.breadth / 2 - node.width / 2;
    node.y = 48 + depth * 112;
    const { children, breadth: _breadth, ...point } = node;
    void _breadth;
    flat.push(point);
    const total =
      children.reduce((sum, child) => sum + child.breadth, 0) +
      Math.max(0, children.length - 1) * 28;
    let left = start + (node.breadth - total) / 2;
    for (const child of children) {
      place(child, left, depth + 1);
      const x1 = node.x + node.width / 2,
        y1 = node.y + node.height;
      const x2 = child.x + child.width / 2,
        y2 = child.y;
      const middle = (y1 + y2) / 2;
      connectors.push({
        id: `${node.id}:${child.id}`,
        path: `M ${x1} ${y1} C ${x1} ${middle}, ${x2} ${middle}, ${x2} ${y2}`,
        type: child.mystery ? 'mystery' : child.shared ? 'shared' : 'diverged',
      });
      left += child.breadth + 28;
    }
  }
  place(root, 48, 0);
  return {
    nodes: flat,
    connectors,
    width: Math.max(300, root.breadth + 96),
    height: Math.max(300, ...flat.map((node) => node.y + node.height + 48)),
  };
}

export function parlancePathLabel(id: string): string {
  return getLanguage(id)
    .lineage.slice(1)
    .map((key) => getParlanceNode(key).name)
    .join(' / ');
}
