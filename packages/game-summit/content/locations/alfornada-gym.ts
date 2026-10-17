import type { LocationSource } from '../../src/registry/schemas.js';

/** Alfornada Gym v1: a quiet stage of glass and light. */
export default {
  id: 'alfornada-gym',
  version: 1,
  name: 'Alfornada Gym',
  blurb: 'A quiet stage of glass and light, still the psychic gym under Gen 9 rules.',
  stage: 'arena',
  palette: {
    sky: '#f0d8ea',
    horizon: '#b07098',
    ground: '#f6e8f2',
    accent: '#d898c0',
    ink: '#24141c',
  },
  overlays: [],
} satisfies LocationSource;
