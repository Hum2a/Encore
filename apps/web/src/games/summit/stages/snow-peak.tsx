/**
 * Mt. Silver backdrop: night sky, stars, two mountain layers, a snowy
 * summit and two battle platforms. Pure SVG drawn with the location palette
 * (CSS variables), so a skin or location can recolour it without new art.
 */
const STARS = [
  [6, 8, 0.9],
  [14, 18, 0.6],
  [22, 6, 0.8],
  [31, 14, 0.5],
  [39, 4, 0.7],
  [47, 11, 0.9],
  [55, 20, 0.5],
  [63, 7, 0.8],
  [71, 16, 0.6],
  [79, 5, 0.9],
  [86, 13, 0.7],
  [93, 22, 0.5],
  [10, 27, 0.4],
  [35, 25, 0.4],
  [67, 28, 0.4],
  [89, 30, 0.4],
] as const;

export function SnowPeakBackdrop() {
  return (
    <svg
      className="summit-stage__art"
      viewBox="0 0 100 62.5"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id="summit-snowpeak-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--summit-stage-sky)" />
          <stop offset="1" stopColor="var(--summit-stage-horizon)" />
        </linearGradient>
      </defs>
      <rect width="100" height="62.5" fill="url(#summit-snowpeak-sky)" />
      {STARS.map(([x, y, o]) => (
        <circle
          key={`${x}-${y}`}
          cx={x}
          cy={y}
          r={0.35}
          fill="var(--summit-stage-ink)"
          opacity={o}
        />
      ))}
      <path
        d="M0 40 L12 28 L22 34 L34 22 L46 33 L58 24 L70 31 L82 21 L100 33 L100 62.5 L0 62.5 Z"
        fill="var(--summit-stage-horizon)"
        opacity="0.55"
      />
      <path
        d="M0 46 L18 32 L28 38 L44 25 L56 36 L66 30 L80 40 L100 34 L100 62.5 L0 62.5 Z"
        fill="var(--summit-stage-sky)"
        opacity="0.7"
      />
      <path d="M38 30 L44 25 L50 30 L47 29 L44 31 L41 29 Z" fill="var(--summit-stage-ground)" />
      <path d="M0 50 Q50 41 100 48 L100 62.5 L0 62.5 Z" fill="var(--summit-stage-ground)" />
      <ellipse cx="72" cy="40.5" rx="16" ry="3.2" fill="var(--summit-stage-ink)" opacity="0.55" />
      <ellipse cx="28" cy="56" rx="19" ry="3.6" fill="var(--summit-stage-horizon)" opacity="0.35" />
    </svg>
  );
}

/** Light snowfall; removed (or frozen) under prefers-reduced-motion by CSS. */
export function SnowfallOverlay({ intensity }: { intensity: 'light' | 'medium' | 'heavy' }) {
  const count = intensity === 'heavy' ? 36 : intensity === 'medium' ? 24 : 14;
  return (
    <div className="summit-overlay summit-overlay--snowfall" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <span
          key={i}
          className="summit-flake"
          style={{
            left: `${(i * 37) % 100}%`,
            animationDelay: `${-((i * 7) % 11)}s`,
            animationDuration: `${8 + ((i * 5) % 6)}s`,
          }}
        />
      ))}
    </div>
  );
}
