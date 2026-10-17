import type { LocationSource } from '../../src/registry/schemas.js';

/** Santalune Gym v1: a meadow hall of patterned wings. */
export default {
  id: 'santalune-gym',
  version: 1,
  name: 'Santalune Gym',
  blurb: 'A meadow hall of patterned wings, still the bug gym under Gen 6 rules.',
  stage: 'meadow',
  palette: {
    sky: '#c8d8a0',
    horizon: '#4a6830',
    ground: '#e6efd0',
    accent: '#c0a040',
    ink: '#1a220e',
  },
  overlays: [],
} satisfies LocationSource;
