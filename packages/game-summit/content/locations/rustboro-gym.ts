import type { LocationSource } from '../../src/registry/schemas.js';

/** Rustboro Gym v1: a stone hall at the start of the Hoenn road. */
export default {
  id: 'rustboro-gym',
  version: 1,
  name: 'Rustboro Gym',
  blurb: 'A quarry hall of cut stone, still the first Hoenn gym under Gen 3 rules.',
  stage: 'cave',
  palette: {
    sky: '#c4b8a4',
    horizon: '#6e6254',
    ground: '#e4d8c8',
    accent: '#a09078',
    ink: '#241c14',
  },
  overlays: [],
} satisfies LocationSource;
