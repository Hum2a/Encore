import type { LocationSource } from '../../src/registry/schemas.js';

/** Indigo Plateau v1: the league hall. */
export default {
  id: 'indigo-plateau',
  version: 1,
  name: 'Indigo Plateau',
  blurb: 'The league hall where the strongest trainers gather.',
  stage: 'arena',
  palette: {
    sky: '#22314f',
    horizon: '#3c5179',
    ground: '#cfd4de',
    accent: '#d8a73a',
    ink: '#f5f7fb',
  },
  overlays: [],
} satisfies LocationSource;
