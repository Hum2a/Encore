import type { LocationSource } from '../../src/registry/schemas.js';

/** Mauville Gym v1: an electric floor in the city centre. */
export default {
  id: 'mauville-gym',
  version: 1,
  name: 'Mauville Gym',
  blurb: 'A bright arena of cables and glass, still live under Gen 3 rules.',
  stage: 'arena',
  palette: {
    sky: '#f4e8a8',
    horizon: '#8a7430',
    ground: '#efe6c4',
    accent: '#d4b43a',
    ink: '#24200c',
  },
  overlays: [],
} satisfies LocationSource;
