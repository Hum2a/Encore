/**
 * Reusable stage backdrops for v1.2 locations. Like `snow-peak`, each is a
 * pure SVG coloured only by the location palette (CSS variables), so a new
 * location picks a stage id in content and needs no new art or app code.
 */
function Sky({ id }: { id: string }) {
  return (
    <>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--summit-stage-sky)" />
          <stop offset="1" stopColor="var(--summit-stage-horizon)" />
        </linearGradient>
      </defs>
      <rect width="100" height="62.5" fill={`url(#${id})`} />
    </>
  );
}

function Platforms() {
  return (
    <>
      <ellipse cx="72" cy="40.5" rx="16" ry="3.2" fill="var(--summit-stage-ink)" opacity="0.4" />
      <ellipse cx="28" cy="56" rx="19" ry="3.6" fill="var(--summit-stage-horizon)" opacity="0.4" />
    </>
  );
}

/** Cave: a rock ceiling, stalactites and a still floor. */
export function CaveBackdrop() {
  return (
    <svg
      className="summit-stage__art"
      viewBox="0 0 100 62.5"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      <Sky id="summit-cave-sky" />
      <path
        d="M0 0 H100 V10 L92 16 L86 9 L78 19 L70 8 L60 15 L52 7 L44 17 L34 9 L26 18 L16 8 L8 14 L0 9 Z"
        fill="var(--summit-stage-sky)"
      />
      <path
        d="M0 44 L14 36 L26 40 L40 33 L54 39 L68 34 L82 38 L100 32 L100 62.5 L0 62.5 Z"
        fill="var(--summit-stage-horizon)"
        opacity="0.7"
      />
      <path d="M0 50 Q50 44 100 49 L100 62.5 L0 62.5 Z" fill="var(--summit-stage-ground)" />
      <path
        d="M58 46 Q72 44 86 46"
        stroke="var(--summit-stage-accent)"
        strokeWidth="0.4"
        fill="none"
        opacity="0.6"
      />
      <Platforms />
    </svg>
  );
}

/** Arena: a league hall with columns and a lit floor. */
export function ArenaBackdrop() {
  const columns = [8, 24, 76, 92];
  return (
    <svg
      className="summit-stage__art"
      viewBox="0 0 100 62.5"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      <Sky id="summit-arena-sky" />
      {columns.map((x) => (
        <rect
          key={x}
          x={x - 2.5}
          y="6"
          width="5"
          height="40"
          fill="var(--summit-stage-horizon)"
          opacity="0.8"
        />
      ))}
      <rect x="0" y="4" width="100" height="3" fill="var(--summit-stage-accent)" opacity="0.7" />
      <path d="M0 46 H100 V62.5 H0 Z" fill="var(--summit-stage-ground)" />
      <path d="M10 62.5 L40 46 H60 L90 62.5 Z" fill="var(--summit-stage-accent)" opacity="0.25" />
      <Platforms />
    </svg>
  );
}

/** Sea: open water and a pale shore. */
export function SeaBackdrop() {
  return (
    <svg
      className="summit-stage__art"
      viewBox="0 0 100 62.5"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      <Sky id="summit-sea-sky" />
      <path d="M0 30 H100 V62.5 H0 Z" fill="var(--summit-stage-accent)" opacity="0.85" />
      {[34, 38, 42].map((y, i) => (
        <path
          key={y}
          d={`M${i * 7} ${y} q6 -1.2 12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0`}
          stroke="var(--summit-stage-ink)"
          strokeWidth="0.35"
          fill="none"
          opacity="0.35"
        />
      ))}
      <path d="M0 50 Q50 45 100 50 L100 62.5 L0 62.5 Z" fill="var(--summit-stage-ground)" />
      <Platforms />
    </svg>
  );
}

/** Meadow: rolling hills, short grass and a bright sky. */
export function MeadowBackdrop() {
  return (
    <svg
      className="summit-stage__art"
      viewBox="0 0 100 62.5"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      <Sky id="summit-meadow-sky" />
      <path
        d="M0 38 Q20 28 40 36 T80 33 T100 35 L100 62.5 L0 62.5 Z"
        fill="var(--summit-stage-horizon)"
      />
      <path d="M0 48 Q50 40 100 47 L100 62.5 L0 62.5 Z" fill="var(--summit-stage-ground)" />
      {[12, 30, 58, 84].map((x) => (
        <path
          key={x}
          d={`M${x} 47 l1 -3 l1 3 l1 -2.5 l1 2.5`}
          stroke="var(--summit-stage-accent)"
          strokeWidth="0.4"
          fill="none"
        />
      ))}
      <Platforms />
    </svg>
  );
}

/** Static mist band; never animated. */
export function FogOverlay({ intensity }: { intensity: 'light' | 'medium' | 'heavy' }) {
  const opacity = intensity === 'heavy' ? 0.45 : intensity === 'medium' ? 0.3 : 0.18;
  return (
    <div className="summit-overlay summit-overlay--fog" aria-hidden="true" style={{ opacity }} />
  );
}
