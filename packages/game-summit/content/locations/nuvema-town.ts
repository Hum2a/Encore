import type { LocationSource } from '../../src/registry/schemas.js';

/** Nuvema Town v1: the starting green where the rival rotation meets. */
export default {
  id: 'nuvema-town',
  version: 1,
  name: 'Nuvema Town',
  blurb: 'A starting green above the bay, where the rival rotation meets.',
  stage: 'meadow',
  palette: {
    sky: '#b7d9f2',
    horizon: '#7eb8c9',
    ground: '#d5e7b0',
    accent: '#3d7a62',
    ink: '#1a3328',
  },
  overlays: [],
} satisfies LocationSource;
