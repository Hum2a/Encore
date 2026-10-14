import {
  getGuessedAnimal,
  layoutKinshipTree,
  revealedLineage,
  visibleTree,
  type KinshipPlayState,
} from '@encore/game-kinship';
import { usePointerInput } from '@encore/ui-kit';
import {
  forwardRef,
  useCallback,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
} from 'react';

export interface KinshipTreeHandle {
  zoom: (direction: number) => void;
  fit: () => void;
}
interface Props {
  state: KinshipPlayState;
  buttonProps: (action: string) => {
    'data-kinship-action': string;
    onClick: (event: React.MouseEvent<HTMLButtonElement>) => void;
  };
}
export const KinshipTree = forwardRef<KinshipTreeHandle, Props>(function KinshipTree(
  { state, buttonProps },
  ref,
) {
  const viewport = useRef<HTMLDivElement>(null);
  const gradientId = useId().replace(/:/g, '');
  const rankColour = (rank: string) =>
    `var(${rank === 'kingdom' ? '--encore-kinship-root' : rank === 'class' ? '--encore-accent' : rank === 'family' ? '--encore-kinship-leaf' : '--encore-success'})`;
  const world = useRef<HTMLDivElement>(null);
  const nodeElements = useRef(new Map<string, HTMLDivElement>());
  const edgeElements = useRef(new Map<string, SVGPathElement>());
  const positions = useRef(new Map<string, { x: number; y: number }>());
  const camera = useRef({ x: 0, y: 0, scale: 1 });
  const press = useRef<{ x: number; y: number; cameraX: number; cameraY: number } | null>(null);
  const panFrame = useRef<number | null>(null);
  const known = revealedLineage(state);
  const tip = known.at(-1)!;
  const layout = useMemo(
    () => layoutKinshipTree(visibleTree(state), tip, state.status === 'playing'),
    [state, tip],
  );
  const layoutRef = useRef(layout);
  layoutRef.current = layout;
  const paintCamera = useCallback(() => {
    if (world.current)
      world.current.style.transform = `translate(${camera.current.x}px, ${camera.current.y}px) scale(${camera.current.scale})`;
  }, []);
  const fit = useCallback(
    (follow = false) => {
      if (!viewport.current) return;
      const width = viewport.current.clientWidth;
      const height = viewport.current.clientHeight;
      const scene = layoutRef.current;
      const fitted = Math.min(width / (scene.width + 24), height / (scene.height + 24), 1);
      const scale = follow ? Math.max(0.75, fitted) : fitted;
      const mystery = scene.nodes.find((node) => node.mystery);
      const centre =
        follow && mystery && scene.width * scale > width ? mystery.x - 100 : scene.width / 2;
      camera.current = {
        x: width / 2 - centre * scale,
        y: (height - scene.height * scale) / 2,
        scale,
      };
      paintCamera();
    },
    [paintCamera],
  );
  const zoom = useCallback(
    (direction: number) => {
      if (!viewport.current) return;
      const previous = camera.current;
      const scale = Math.max(0.12, Math.min(2, previous.scale * (direction > 0 ? 1.25 : 0.8)));
      const cx = viewport.current.clientWidth / 2;
      const cy = viewport.current.clientHeight / 2;
      camera.current = {
        scale,
        x: cx - ((cx - previous.x) * scale) / previous.scale,
        y: cy - ((cy - previous.y) * scale) / previous.scale,
      };
      paintCamera();
    },
    [paintCamera],
  );
  useImperativeHandle(ref, () => ({ zoom, fit: () => fit() }), [zoom, fit]);
  useLayoutEffect(() => {
    const observer = new ResizeObserver(() => fit(true));
    if (viewport.current) observer.observe(viewport.current);
    return () => {
      observer.disconnect();
      if (panFrame.current !== null) cancelAnimationFrame(panFrame.current);
    };
  }, [fit]);
  useLayoutEffect(() => {
    const initial = new Map(positions.current);
    const started = performance.now();
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let frame = 0;
    function draw(now: number) {
      const progress = reduced ? 1 : Math.min(1, (now - started) / 480);
      const eased = 1 - (1 - progress) ** 3;
      for (const point of layout.nodes) {
        const from =
          initial.get(point.id) ?? (point.parentId ? initial.get(point.parentId) : null) ?? point;
        const x = from.x + (point.x - from.x) * eased;
        const y = from.y + (point.y - from.y) * eased;
        positions.current.set(point.id, { x, y });
        const element = nodeElements.current.get(point.id);
        if (element) element.style.transform = `translate(${x - 88}px, ${y - 36}px)`;
      }
      for (const edge of layout.links) {
        const from = positions.current.get(edge.from.id)!;
        const to = positions.current.get(edge.to.id)!;
        const middle = (from.y + to.y) / 2;
        edgeElements.current
          .get(edge.id)
          ?.setAttribute(
            'd',
            `M${from.x},${from.y + 36} C${from.x},${middle} ${to.x},${middle} ${to.x},${to.y - 36}`,
          );
      }
      if (progress < 1) frame = requestAnimationFrame(draw);
    }
    fit(true);
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [layout, fit]);
  const { pointerHandlers } = usePointerInput({
    trackPath: false,
    snapTolerance: 0,
    getCellRects: () =>
      viewport.current
        ? [
            {
              row: 0,
              col: 0,
              x: 0,
              y: 0,
              width: viewport.current.clientWidth,
              height: viewport.current.clientHeight,
              size: 1,
            },
          ]
        : [],
    onCellPress: (_cell, event) => {
      if (world.current) {
        const matrix = new DOMMatrixReadOnly(getComputedStyle(world.current).transform);
        camera.current = { x: matrix.m41, y: matrix.m42, scale: matrix.a };
      }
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
      if (panFrame.current === null)
        panFrame.current = requestAnimationFrame(() => {
          paintCamera();
          panFrame.current = null;
        });
    },
    onCellRelease: () => {
      if (panFrame.current !== null) cancelAnimationFrame(panFrame.current);
      panFrame.current = null;
      paintCamera();
      press.current = null;
      viewport.current?.classList.remove('kinship-tree__viewport--panning');
    },
  });
  return (
    <div className="kinship-tree" role="region" aria-label="Revealed classification tree">
      <div className="kinship-tree__toolbar">
        <div className="kinship-tree__legend">
          <span>Shared ancestry</span>
          <span>Your guesses</span>
        </div>
        <div role="group" aria-label="Tree navigation">
          <button
            className="encore-focus-ring"
            type="button"
            aria-label="Zoom out"
            {...buttonProps('zoom-out')}
          >
            -
          </button>
          <button
            className="encore-focus-ring"
            type="button"
            aria-label="Zoom in"
            {...buttonProps('zoom-in')}
          >
            +
          </button>
          <button className="encore-focus-ring" type="button" {...buttonProps('fit-tree')}>
            Fit tree
          </button>
        </div>
      </div>
      <div
        ref={viewport}
        className="kinship-tree__viewport encore-focus-ring"
        tabIndex={0}
        role="group"
        aria-label="Tree canvas. Drag to move; arrow keys pan; plus and minus zoom; zero fits the tree."
        {...pointerHandlers}
        onKeyDown={(event) => {
          if (event.key === '+' || event.key === '=') {
            event.preventDefault();
            zoom(1);
          } else if (event.key === '-') {
            event.preventDefault();
            zoom(-1);
          } else if (event.key === '0' || event.key === 'Home') {
            event.preventDefault();
            fit();
          } else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
            event.preventDefault();
            camera.current.x +=
              event.key === 'ArrowLeft' ? 40 : event.key === 'ArrowRight' ? -40 : 0;
            camera.current.y += event.key === 'ArrowUp' ? 40 : event.key === 'ArrowDown' ? -40 : 0;
            paintCamera();
          }
        }}
      >
        <div
          ref={world}
          className="kinship-tree__world"
          style={{ width: layout.width, height: layout.height }}
        >
          <svg
            width={layout.width}
            height={layout.height}
            aria-hidden="true"
            className="kinship-tree__branches"
          >
            <defs>
              {layout.links
                .filter((edge) => edge.to.shared && !edge.to.mystery)
                .map((edge) => (
                  <linearGradient
                    key={edge.id}
                    id={`${gradientId}-${edge.id}`}
                    x1={edge.from.x}
                    y1={edge.from.y + 36}
                    x2={edge.to.x}
                    y2={edge.to.y - 36}
                    gradientUnits="userSpaceOnUse"
                  >
                    <stop offset="0%" stopColor={rankColour(edge.from.rank)} />
                    <stop offset="100%" stopColor={rankColour(edge.to.rank)} />
                  </linearGradient>
                ))}
            </defs>
            {layout.links.map((edge) => (
              <path
                key={edge.id}
                ref={(element) => {
                  if (element) edgeElements.current.set(edge.id, element);
                  else edgeElements.current.delete(edge.id);
                }}
                className={`kinship-tree__edge${edge.to.shared ? ' kinship-tree__edge--shared' : ''}${edge.to.mystery ? ' kinship-tree__edge--mystery' : ''}`}
                style={
                  edge.to.shared && !edge.to.mystery
                    ? { stroke: `url(#${gradientId}-${edge.id})` }
                    : {}
                }
              />
            ))}
          </svg>
          {layout.nodes.map((node) => {
            const number = state.guesses.findIndex((guess) => guess.animalId === node.id);
            const label =
              node.rank === 'species' ? getGuessedAnimal(state, node.id).name : node.name;
            return (
              <div
                key={node.id}
                data-tree-node={node.id}
                ref={(element) => {
                  if (element) nodeElements.current.set(node.id, element);
                  else nodeElements.current.delete(node.id);
                }}
                className={`kinship-tree__node kinship-tree__node--${node.rank}${node.shared ? ' kinship-tree__node--shared' : ''}${node.mystery ? ' kinship-tree__node--mystery' : ''}`}
              >
                <small>
                  {node.mystery
                    ? 'Find this species'
                    : number >= 0
                      ? `Guess ${number + 1}`
                      : `${node.rank}${node.shared ? ' / shared' : ''}`}
                </small>
                <strong>{node.mystery ? '?' : label}</strong>
                {node.mystery && <span>Mystery animal</span>}
              </div>
            );
          })}
        </div>
      </div>
      <p className="kinship-tree__help">Drag to explore. Zoom in for a closer look.</p>
    </div>
  );
});
