import type { LocationSource } from '../../src/registry/schemas.js';

/** Seafolk v1: a painted village for the fairy exhibition. */
export default {
  id: 'seafolk-trial',
  version: 1,
  name: 'Seafolk',
  blurb: 'A painted sea village, the fairy trial under Gen 7 rules.',
  stage: 'sea',
  palette: {
    sky: '#d8e8f8',
    horizon: '#68a0c0',
    ground: '#f8e0ec',
    accent: '#e890c0',
    ink: '#201820',
  },
  overlays: [],
} satisfies LocationSource;
