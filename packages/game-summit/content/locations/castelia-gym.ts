import type { LocationSource } from '../../src/registry/schemas.js';

/** Castelia Gym v1: a rooftop garden over the city. */
export default {
  id: 'castelia-gym',
  version: 1,
  name: 'Castelia Gym',
  blurb: 'A rooftop garden over the city, still the bug gym under Gen 5 rules.',
  stage: 'meadow',
  palette: {
    sky: '#dcecc4',
    horizon: '#5c7840',
    ground: '#eef3d8',
    accent: '#8eb04a',
    ink: '#1c2410',
  },
  overlays: [],
} satisfies LocationSource;
