import type { LocationSource } from '../../src/registry/schemas.js';

/** Vaniville Town v1: a meadow path at the edge of a small town. */
export default {
  id: 'vaniville-town',
  version: 1,
  name: 'Vaniville Town',
  blurb: 'A meadow path out of a small town, where friends meet before the road.',
  stage: 'meadow',
  palette: {
    sky: '#b7d4f0',
    horizon: '#7aaa62',
    ground: '#e7d7a8',
    accent: '#d07a8a',
    ink: '#2a2418',
  },
  overlays: [],
} satisfies LocationSource;
