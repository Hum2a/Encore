import type { LocationSource } from '../../src/registry/schemas.js';

/** Dewford Gym v1: a fighting ring on a small island. */
export default {
  id: 'dewford-gym',
  version: 1,
  name: 'Dewford Gym',
  blurb: 'A sea-facing ring where the second Hoenn gym still fights under Gen 3 rules.',
  stage: 'sea',
  palette: {
    sky: '#d4c4b0',
    horizon: '#6a5040',
    ground: '#e8d4c4',
    accent: '#c47848',
    ink: '#241810',
  },
  overlays: [],
} satisfies LocationSource;
