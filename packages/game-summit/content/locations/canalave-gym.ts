import type { LocationSource } from '../../src/registry/schemas.js';

/** Canalave Gym v1: a steel hall in the library city. */
export default {
  id: 'canalave-gym',
  version: 1,
  name: 'Canalave Gym',
  blurb: 'A harbour hall of plate and rivet, still the steel gym under Gen 4 rules.',
  stage: 'arena',
  palette: {
    sky: '#c8d0d8',
    horizon: '#4a5868',
    ground: '#e4e8ec',
    accent: '#8898a8',
    ink: '#14181c',
  },
  overlays: [],
} satisfies LocationSource;
