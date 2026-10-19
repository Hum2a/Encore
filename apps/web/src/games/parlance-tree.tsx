import { layoutParlanceTree, type ParlancePlayState } from '@encore/game-parlance';
import { usePointerInput } from '@encore/ui-kit';
import {
  forwardRef,
  useCallback,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
} from 'react';

export interface ParlanceTreeHandle {
  zoom(direction: number): void;
  fit(): void;
}
const PAN_STEPS: Readonly<Record<string, readonly [number, number]>> = {
  ArrowLeft: [32, 0],
  ArrowRight: [-32, 0],
  ArrowUp: [0, 32],
  ArrowDown: [0, -32],
};
export const ParlanceTree = forwardRef<
  ParlanceTreeHandle,
  { state: ParlancePlayState; onInspect(id: string): void; shakeId?: string | null }
>(function ParlanceTree({ state, onInspect, shakeId }, ref) {
  const viewport = useRef<HTMLDivElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  const world = useRef<HTMLDivElement>(null);
  const camera = useRef({ x: 0, y: 0, scale: 1 });
  const press = useRef<{ x: number; y: number; cameraX: number; cameraY: number } | null>(null);
  const frame = useRef<number | null>(null);
  const layout = useMemo(() => layoutParlanceTree(state), [state]);
  const paint = useCallback(() => {
    if (world.current)
      world.current.style.transform = `translate(${camera.current.x}px, ${camera.current.y}px) scale(${camera.current.scale})`;
  }, []);
  const fit = useCallback(
    (follow = false) => {
      const view = viewport.current;
      if (!view || view.clientWidth < 20 || view.clientHeight < 20) return;
      const nodes = follow ? layout.nodes.filter((node) => node.shared) : layout.nodes;
      const minX = Math.min(...nodes.map((node) => node.x)),
        minY = Math.min(...nodes.map((node) => node.y));
      const maxX = Math.max(...nodes.map((node) => node.x + node.width)),
        maxY = Math.max(...nodes.map((node) => node.y + node.height));
      const scale = Math.max(
        0.2,
        Math.min(
          follow ? 1.35 : 1,
          view.clientWidth / (maxX - minX + 64),
          view.clientHeight / (maxY - minY + 64),
        ),
      );
      camera.current = {
        scale,
        x: view.clientWidth / 2 - ((minX + maxX) / 2) * scale,
        y: view.clientHeight / 2 - ((minY + maxY) / 2) * scale,
      };
      paint();
    },
    [layout, paint],
  );
  const zoom = useCallback(
    (direction: number) => {
      const view = viewport.current;
      if (!view) return;
      const previous = camera.current,
        scale = Math.max(0.2, Math.min(2, previous.scale * (direction > 0 ? 1.25 : 0.8)));
      const cx = view.clientWidth / 2,
        cy = view.clientHeight / 2;
      camera.current = {
        scale,
        x: cx - ((cx - previous.x) * scale) / previous.scale,
        y: cy - ((cy - previous.y) * scale) / previous.scale,
      };
      paint();
    },
    [paint],
  );
  useImperativeHandle(ref, () => ({ zoom, fit: () => fit() }), [zoom, fit]);
  useLayoutEffect(() => {
    fit();
    const observer = new ResizeObserver(() => fit());
    if (viewport.current) observer.observe(viewport.current);
    return () => {
      observer.disconnect();
      if (frame.current !== null) cancelAnimationFrame(frame.current);
    };
  }, [fit, state.guesses.length]);
  const { pointerHandlers } = usePointerInput({
    trackPath: false,
    snapTolerance: 0,
    getCellRects: () =>
      surface.current
        ? [
            {
              row: 0,
              col: 0,
              x: 0,
              y: 0,
              size: 1,
              width: surface.current.clientWidth,
              height: surface.current.clientHeight,
            },
          ]
        : [],
    onCellPress: (_cell, event) => {
      press.current = {
        x: event.clientX,
        y: event.clientY,
        cameraX: camera.current.x,
        cameraY: camera.current.y,
      };
      viewport.current?.classList.add('kinship-tree__viewport--panning');
    },
    onDragMove: (event) => {
      if (!press.current) return;
      camera.current.x = press.current.cameraX + event.clientX - press.current.x;
      camera.current.y = press.current.cameraY + event.clientY - press.current.y;
      if (frame.current === null)
        frame.current = requestAnimationFrame(() => {
          paint();
          frame.current = null;
        });
    },
    onCellRelease: () => {
      press.current = null;
      viewport.current?.classList.remove('kinship-tree__viewport--panning');
      paint();
    },
  });
  return (
    <div className="kinship-tree parlance-map" role="region" aria-label="Revealed language tree">
      <div
        ref={viewport}
        className="kinship-tree__viewport encore-focus-ring"
        tabIndex={0}
        role="group"
        aria-label="Tree canvas. Drag to move or use arrow keys."
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget) return;
          const delta = PAN_STEPS[event.key];
          if (delta) {
            event.preventDefault();
            camera.current.x += delta[0]!;
            camera.current.y += delta[1]!;
            paint();
          } else if (event.key === '+' || event.key === '=') {
            event.preventDefault();
            zoom(1);
          } else if (event.key === '-') {
            event.preventDefault();
            zoom(-1);
          } else if (event.key === 'Home') {
            event.preventDefault();
            fit();
          }
        }}
      >
        <div ref={surface} className="parlance-tree__pan" aria-hidden="true" {...pointerHandlers} />
        <div
          ref={world}
          className="kinship-tree__world parlance-tree__world"
          style={{ width: layout.width, height: layout.height }}
        >
          <svg
            width={layout.width}
            height={layout.height}
            className="kinship-tree__branches"
            aria-hidden="true"
          >
            {layout.connectors.map((edge) => (
              <path
                key={edge.id}
                d={edge.path}
                className={`kinship-tree__edge kinship-tree__edge--${edge.type}`}
              />
            ))}
          </svg>
          {layout.nodes.map((node) => {
            const classes = `kinship-tree__node${node.id === 'world-languages' ? ' kinship-tree__node--kingdom' : ''}${node.shared ? ' kinship-tree__node--shared' : ''}${node.mystery ? ' kinship-tree__node--mystery' : ''}${node.id === shakeId ? ' kinship-tree__node--shake' : ''}`;
            const body = (
              <>
                <small>
                  {node.mystery
                    ? 'Find this language'
                    : node.guessed
                      ? `Guess ${node.guessIndex}`
                      : `${node.id === 'world-languages' ? 'Navigation root' : node.kind === 'group' ? 'Family branch' : 'Language'}${node.shared && node.id !== 'world-languages' ? ' / shared' : ''}`}
                </small>
                <strong>{node.name}</strong>
                {node.mystery && <span>Follow the revealed branch</span>}
                {node.target && <span>The answer</span>}
              </>
            );
            const style = { left: node.x, top: node.y, width: node.width, height: node.height };
            return node.mystery ? (
              <div key={node.id} className={classes} style={style} data-tree-node={node.id}>
                {body}
              </div>
            ) : (
              <button
                type="button"
                key={node.id}
                className={`${classes} encore-focus-ring`}
                style={style}
                data-tree-node={node.id}
                onClick={() => onInspect(node.id)}
              >
                {body}
              </button>
            );
          })}
        </div>
      </div>
      <p className="kinship-tree__help">Follow each guess through its branches. Drag to explore.</p>
    </div>
  );
});
