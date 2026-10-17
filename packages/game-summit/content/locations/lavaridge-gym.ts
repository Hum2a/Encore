import type { LocationSource } from '../../src/registry/schemas.js';

/** Lavaridge Gym v1: a hot hall above the springs. */
export default {
  id: 'lavaridge-gym',
  version: 1,
  name: 'Lavaridge Gym',
  blurb: 'A sunlit hall of steam and ash, still the fire gym under Gen 3 rules.',
  stage: 'arena',
  palette: {
    sky: '#f0c8a8',
    horizon: '#8a4030',
    ground: '#e8d0bc',
    accent: '#d06038',
    ink: '#2a140c',
  },
  overlays: [{ kind: 'sunlight', intensity: 'medium', reducedMotion: 'static' }],
} satisfies LocationSource;
