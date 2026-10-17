import type { LocationSource } from '../../src/registry/schemas.js';

/** Hammerlocke Gym v1: a sanded vault for the dragon exhibition. */
export default {
  id: 'hammerlocke-gym',
  version: 1,
  name: 'Hammerlocke Gym',
  blurb: 'A vaulted hall where the dragon gym kicks up sand.',
  stage: 'cave',
  palette: {
    sky: '#d4c4a4',
    horizon: '#8a6840',
    ground: '#e8dcc8',
    accent: '#c49858',
    ink: '#24180e',
  },
  overlays: [{ kind: 'sandstorm', intensity: 'light', reducedMotion: 'hide' }],
} satisfies LocationSource;
