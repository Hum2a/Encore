import type { LocationSource } from '../../src/registry/schemas.js';

/** Medali Gym v1: a plain hall off the market. */
export default {
  id: 'medali-gym',
  version: 1,
  name: 'Medali Gym',
  blurb: 'A plain hall off the market, still the normal gym under Gen 9 rules.',
  stage: 'arena',
  palette: {
    sky: '#f0e6d4',
    horizon: '#a89070',
    ground: '#f6f0e4',
    accent: '#d4b896',
    ink: '#241c12',
  },
  overlays: [],
} satisfies LocationSource;
