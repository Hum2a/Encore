import type { LocationSource } from '../../src/registry/schemas.js';

/** Oreburgh Gym v1: a mine hall at the start of the Sinnoh road. */
export default {
  id: 'oreburgh-gym',
  version: 1,
  name: 'Oreburgh Gym',
  blurb: 'A cut-stone mine hall, still the first Sinnoh gym under Gen 4 rules.',
  stage: 'cave',
  palette: {
    sky: '#c8b8a4',
    horizon: '#6a5848',
    ground: '#e4d6c4',
    accent: '#a08868',
    ink: '#24180e',
  },
  overlays: [],
} satisfies LocationSource;
