import type { LocationSource } from '../../src/registry/schemas.js';

/** Sinnoh League v1: the champion's chamber. */
export default {
  id: 'sinnoh-league',
  version: 1,
  name: 'Sinnoh League',
  blurb: "The champion's chamber at the top of the Sinnoh League.",
  stage: 'arena',
  palette: {
    sky: '#2b2540',
    horizon: '#4a3f6b',
    ground: '#dcd6ea',
    accent: '#c9a2e8',
    ink: '#f6f3fb',
  },
  overlays: [],
} satisfies LocationSource;
