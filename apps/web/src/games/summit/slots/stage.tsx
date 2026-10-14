import type { CSSProperties, ReactNode } from 'react';
import {
  ArenaBackdrop,
  CaveBackdrop,
  FogOverlay,
  MeadowBackdrop,
  SeaBackdrop,
} from '../stages/backdrops.js';
import { SnowfallOverlay, SnowPeakBackdrop } from '../stages/snow-peak.js';

export interface StageLocation {
  stage: string;
  palette: { sky: string; horizon: string; ground: string; accent: string; ink: string };
  overlays: ReadonlyArray<{
    kind: string;
    intensity: 'light' | 'medium' | 'heavy';
    reducedMotion: 'hide' | 'static';
  }>;
}

export interface StageProps {
  location: StageLocation;
  /** Battle weather (`RainDance`, `Sandstorm`, ...) tints the stage. */
  weather?: string | null;
  foe: ReactNode;
  ally: ReactNode;
  foeHp: ReactNode;
  allyHp: ReactNode;
  label: string;
}

const BACKDROPS: Record<string, () => ReactNode> = {
  'snow-peak': () => <SnowPeakBackdrop />,
  cave: () => <CaveBackdrop />,
  arena: () => <ArenaBackdrop />,
  sea: () => <SeaBackdrop />,
  meadow: () => <MeadowBackdrop />,
};

/** Stage ids with art; anything else draws a plain palette gradient. */
export const STAGE_IDS = Object.keys(BACKDROPS);

export function Stage({ location, weather, foe, ally, foeHp, allyHp, label }: StageProps) {
  const palette: CSSProperties = {
    ['--summit-stage-sky' as string]: location.palette.sky,
    ['--summit-stage-horizon' as string]: location.palette.horizon,
    ['--summit-stage-ground' as string]: location.palette.ground,
    ['--summit-stage-accent' as string]: location.palette.accent,
    ['--summit-stage-ink' as string]: location.palette.ink,
  };
  const backdrop = BACKDROPS[location.stage];
  return (
    <section
      className={`summit-stage summit-stage--${location.stage}${weather ? ` summit-stage--weather-${weather.toLowerCase()}` : ''}`}
      style={palette}
      aria-label={label}
    >
      {backdrop ? backdrop() : <div className="summit-stage__art summit-stage__art--plain" />}
      {location.overlays.map((overlay) =>
        overlay.kind === 'snowfall' ? (
          <div
            key={overlay.kind}
            className={`summit-overlay-wrap summit-overlay-wrap--rm-${overlay.reducedMotion}`}
          >
            <SnowfallOverlay intensity={overlay.intensity} />
          </div>
        ) : overlay.kind === 'fog' ? (
          <FogOverlay key={overlay.kind} intensity={overlay.intensity} />
        ) : null,
      )}
      {weather ? <div className="summit-weather" aria-hidden="true" /> : null}
      <div className="summit-stage__foe">{foe}</div>
      <div className="summit-stage__foe-hp">{foeHp}</div>
      <div className="summit-stage__ally">{ally}</div>
      <div className="summit-stage__ally-hp">{allyHp}</div>
    </section>
  );
}
