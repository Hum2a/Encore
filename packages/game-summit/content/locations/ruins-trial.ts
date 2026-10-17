import type { LocationSource } from '../../src/registry/schemas.js';

/** Ruins v1: a cut-stone cave for the rock exhibition. */
export default {
  id: 'ruins-trial',
  version: 1,
  name: 'Ruins',
  blurb: 'A cut-stone cave of old carvings, the rock trial under Gen 7 rules.',
  stage: 'cave',
  palette: {
    sky: '#d8d0c0',
    horizon: '#6a5848',
    ground: '#e8e0d0',
    accent: '#a89878',
    ink: '#241c14',
  },
  overlays: [],
} satisfies LocationSource;
