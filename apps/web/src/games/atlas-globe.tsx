import { getCountry, type GuessFeedback } from '@encore/game-atlas';
import { geoOrthographic, geoPath, type GeoPermissibleObjects } from 'd3-geo';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { feature } from 'topojson-client';
import { heatFill, heatStep } from './atlas-prefs.js';

type Topology = {
  type: 'Topology';
  objects: { countries: { type: string; geometries: unknown[] } };
  arcs: unknown;
};

interface AtlasGlobeProps {
  guesses: readonly GuessFeedback[];
  colourBlind: boolean;
  focusId?: string | null;
  /** Stroke the answer after give-up or an explicit reveal. */
  outlineId?: string | null;
  disabled?: boolean;
}

export function AtlasGlobe({
  guesses,
  colourBlind,
  focusId,
  outlineId,
  disabled,
}: AtlasGlobeProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [topo, setTopo] = useState<Topology | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rotation, setRotation] = useState<[number, number]>([0, -20]);
  const [scale, setScale] = useState(1);
  const drag = useRef<{ x: number; y: number; rot: [number, number] } | null>(null);

  useEffect(() => {
    let cancelled = false;
    void fetch('/atlas/countries-50m-v1.json')
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load globe map');
        return res.json() as Promise<Topology>;
      })
      .then((data) => {
        if (!cancelled) setTopo(data);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Map load failed');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!focusId) return;
    try {
      const [lon, lat] = getCountry(focusId).centroid;
      setRotation([-lon, -lat]);
    } catch {
      /* ignore unknown */
    }
  }, [focusId]);

  const guessMap = useMemo(() => {
    const map = new Map<string, GuessFeedback>();
    for (const g of guesses) map.set(g.countryId, g);
    return map;
  }, [guesses]);

  const countries = useMemo(() => {
    if (!topo) return [];
    // world-atlas TopoJSON is loosely typed; cast through unknown for the feature collection.
    const collection = feature(topo as never, topo.objects.countries as never) as unknown as {
      features: {
        id?: string;
        properties?: { encoreId?: string | null };
        geometry: GeoPermissibleObjects;
      }[];
    };
    return collection.features
      .map((f) => {
        const id = (f.properties?.encoreId ?? f.id) as string | null | undefined;
        if (!id) return null;
        return { id, geometry: f.geometry };
      })
      .filter(Boolean) as { id: string; geometry: GeoPermissibleObjects }[];
  }, [topo]);

  const width = 420;
  const height = 420;
  const projection = useMemo(() => {
    return geoOrthographic()
      .translate([width / 2, height / 2])
      .scale(180 * scale)
      .rotate(rotation)
      .clipAngle(90);
  }, [rotation, scale]);

  const path = useMemo(() => geoPath(projection), [projection]);

  const onPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (disabled) return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, rot: [...rotation] as [number, number] };
  };
  const onPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!drag.current) return;
    const dx = e.clientX - drag.current.x;
    const dy = e.clientY - drag.current.y;
    setRotation([drag.current.rot[0] + dx * 0.4, drag.current.rot[1] - dy * 0.4]);
  };
  const onPointerUp = () => {
    drag.current = null;
  };
  const onWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    setScale((s) => Math.min(2.4, Math.max(0.7, s * (e.deltaY > 0 ? 0.92 : 1.08))));
  };

  if (error) {
    return (
      <div className="atlas-globe atlas-globe--error" role="status">
        {error}
      </div>
    );
  }
  if (!topo) {
    return (
      <div className="atlas-globe atlas-globe--loading" role="status">
        Loading globe…
      </div>
    );
  }

  return (
    <svg
      ref={svgRef}
      className="atlas-globe"
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label="Interactive globe showing guessed countries"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onWheel={onWheel}
    >
      <circle cx={width / 2} cy={height / 2} r={180 * scale} className="atlas-globe__ocean" />
      {countries.map((c) => {
        const d = path(c.geometry);
        if (!d) return null;
        const guess = guessMap.get(c.id);
        const outlined = outlineId === c.id;
        const fill = guess
          ? heatFill(guess.proximity01, colourBlind, guess.correct)
          : 'var(--atlas-land)';
        const stepLabel = colourBlind && guess ? heatStep(guess.proximity01) : null;
        let xy: [number, number] | null = null;
        if (stepLabel) {
          try {
            const projected = projection(getCountry(c.id).centroid as [number, number]);
            if (projected) xy = [projected[0], projected[1]];
          } catch {
            xy = null;
          }
        }
        return (
          <g key={c.id}>
            <path
              d={d}
              className={`atlas-globe__country${guess ? ' atlas-globe__country--guessed' : ''}${guess?.correct ? ' atlas-globe__country--correct' : ''}${outlined ? ' atlas-globe__country--answer' : ''}`}
              style={{ fill }}
            />
            {stepLabel && xy ? (
              <text
                x={xy[0]}
                y={xy[1]}
                className="atlas-globe__step"
                textAnchor="middle"
                dominantBaseline="middle"
              >
                {stepLabel}
              </text>
            ) : null}
          </g>
        );
      })}
      <circle
        cx={width / 2}
        cy={height / 2}
        r={180 * scale}
        className="atlas-globe__rim"
        fill="none"
      />
    </svg>
  );
}
