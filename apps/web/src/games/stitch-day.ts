import {
  fromCell,
  legalExtends,
  toCell,
  waypointAt,
  type StitchPlayState,
} from '@encore/game-stitch';

/** Segment hues for the live path. High contrast skips these and uses ink. */
export const STITCH_SEGMENT_COLORS = [
  '#2563eb',
  '#0f766e',
  '#b45309',
  '#be123c',
  '#1d4ed8',
  '#047857',
] as const;

export const STITCH_COACH_KEY = 'encore:stitch-coach';

export const STITCH_COACH_STEPS = [
  {
    title: 'Start',
    body: 'Begin on 1 and draw orthogonally into the next open cell.',
  },
  {
    title: 'Through a number',
    body: 'Pass the numbers in order. A later number is blocked until you reach it.',
  },
  {
    title: 'Fill',
    body: 'Fill every cell. The path cannot cross itself or step through a wall.',
  },
] as const;

export const STITCH_DOUBLE_TAP_MS = 400;
export const STITCH_PINCH_MAX_WIDTH = 720;

export function stitchSegmentColor(index: number): string {
  const n = STITCH_SEGMENT_COLORS.length;
  const i = ((index % n) + n) % n;
  return STITCH_SEGMENT_COLORS[i]!;
}

/** Ink on the surface: the high-contrast preset, or the OS contrast preference. */
export function stitchInkPath(preset: string, contrastMore: boolean): boolean {
  return preset === 'highContrast' || contrastMore;
}

/** Last committed edge, shown dashed while the pointer is held. */
export function ghostTail<T>(path: readonly T[], drawing: boolean): readonly [T, T] | null {
  if (!drawing || path.length < 2) return null;
  return [path[path.length - 2]!, path[path.length - 1]!];
}

export function stitchStatusLine(input: {
  solved: boolean;
  pathLength: number;
  cellCount: number;
  nextLabel: number;
}): string {
  if (input.solved) {
    return `Solved. Path length ${input.pathLength}, ${input.cellCount} cells.`;
  }
  return `Next ${input.nextLabel}. Path ${input.pathLength} of ${input.cellCount}.`;
}

export function stitchPinchEnabled(viewportWidth: number): boolean {
  return viewportWidth <= STITCH_PINCH_MAX_WIDTH;
}

export function stitchPinchScale(startScale: number, startDist: number, dist: number): number {
  const clamp = (n: number) => {
    if (!Number.isFinite(n)) return 1;
    return Math.min(2.4, Math.max(1, n));
  };
  if (!(startDist > 0) || !(dist > 0)) return clamp(startScale);
  return clamp(startScale * (dist / startDist));
}

/** Reduced motion draws the path immediately, with no stroke animation. */
export function stitchPathIsInstant(reducedMotion: boolean): boolean {
  return reducedMotion;
}

export function isStitchCoachDismissed(): boolean {
  try {
    return localStorage.getItem(STITCH_COACH_KEY) === '1';
  } catch {
    return false;
  }
}

export function dismissStitchCoach(): void {
  try {
    localStorage.setItem(STITCH_COACH_KEY, '1');
  } catch {
    // ignore quota / private mode
  }
}

export function isStitchDoubleTap(
  previous: { cell: number; at: number } | null,
  cell: number,
  at: number,
  dragged: boolean,
): boolean {
  if (dragged || !previous || previous.cell !== cell) return false;
  const delta = at - previous.at;
  return delta >= 0 && delta < STITCH_DOUBLE_TAP_MS;
}

export type StitchJump =
  | { readonly kind: 'extend'; readonly cells: readonly number[] }
  | { readonly kind: 'backtrack'; readonly steps: number };

/**
 * Double-tap a number: rewind if it is already on the path, or fill forward
 * when every step to it is the only legal move.
 */
export function planStitchJump(state: StitchPlayState, target: number): StitchJump | null {
  const idx = state.path.lastIndexOf(target);
  if (idx >= 0) {
    const steps = state.path.length - 1 - idx;
    return steps > 0 ? { kind: 'backtrack', steps } : null;
  }
  const label = waypointAt(state.puzzle, target);
  if (label === undefined) return null;

  const cells: number[] = [];
  let path = state.path;
  const limit = state.puzzle.rows * state.puzzle.cols;
  for (let i = 0; i < limit; i++) {
    if (path[path.length - 1] === target) return { kind: 'extend', cells };
    const options = legalExtends({ puzzle: state.puzzle, path });
    if (options.length !== 1) return null;
    const next = options[0]!;
    const nextLabel = waypointAt(state.puzzle, next);
    if (nextLabel !== undefined && nextLabel > label) return null;
    cells.push(next);
    path = [...path, next];
  }
  return null;
}

export type StitchKeyAction =
  | { readonly type: 'extend'; readonly to: number }
  | { readonly type: 'backtrack' }
  | { readonly type: 'commit'; readonly to: number }
  | { readonly type: 'ignore' };

const ARROWS: Record<string, readonly [number, number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

/** Arrows extend from the head. Enter commits only when one cell is legal. */
export function stitchKeyAction(state: StitchPlayState, key: string): StitchKeyAction {
  const delta = ARROWS[key];
  if (delta) {
    const { rows, cols } = state.puzzle;
    const head = state.path[state.path.length - 1]!;
    const { row, col } = fromCell(head, cols);
    const nr = row + delta[0];
    const nc = col + delta[1];
    if (nr < 0 || nc < 0 || nr >= rows || nc >= cols) return { type: 'ignore' };
    return { type: 'extend', to: toCell(nr, nc, cols) };
  }
  if (key === 'Backspace') return { type: 'backtrack' };
  if (key === 'Enter') {
    const legal = legalExtends(state);
    if (legal.length === 1) return { type: 'commit', to: legal[0]! };
    return { type: 'ignore' };
  }
  return { type: 'ignore' };
}
