import type { LocationSource } from '../../src/registry/schemas.js';

/** Fuchsia Gym v1: a dim poison hall. */
export default {
  id: 'fuchsia-gym',
  version: 1,
  name: 'Fuchsia Gym',
  blurb: 'A dim hall where the next switch is never the obvious one.',
  stage: 'arena',
  palette: {
    sky: '#3a3044',
    horizon: '#5c4a62',
    ground: '#d8c8d4',
    accent: '#9a6a98',
    ink: '#1a121c',
  },
  overlays: [{ kind: 'fog', intensity: 'light', reducedMotion: 'hide' }],
} satisfies LocationSource;
