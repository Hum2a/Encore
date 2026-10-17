import type { LocationSource } from '../../src/registry/schemas.js';

/** Ilima's Trial v1: a meadow court for the normal exhibition. */
export default {
  id: 'ilima-trial',
  version: 1,
  name: "Ilima's Trial",
  blurb: 'A bright meadow court, the normal trial under Gen 7 rules.',
  stage: 'meadow',
  palette: {
    sky: '#d8ecf4',
    horizon: '#7aa0b0',
    ground: '#e8f0d8',
    accent: '#f0c8a0',
    ink: '#1c2418',
  },
  overlays: [],
} satisfies LocationSource;
