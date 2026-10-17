import type { LocationSource } from '../../src/registry/schemas.js';

/** Wela Volcano v1: a hot cave for the fire exhibition. */
export default {
  id: 'wela-trial',
  version: 1,
  name: 'Wela Volcano',
  blurb: 'A hot cave in the volcano, the fire trial under Gen 7 rules.',
  stage: 'cave',
  palette: {
    sky: '#f0c0a0',
    horizon: '#8a3828',
    ground: '#e8d0bc',
    accent: '#e06030',
    ink: '#2a140c',
  },
  overlays: [{ kind: 'sunlight', intensity: 'medium', reducedMotion: 'static' }],
} satisfies LocationSource;
