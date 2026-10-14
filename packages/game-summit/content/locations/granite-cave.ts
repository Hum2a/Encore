import type { LocationSource } from '../../src/registry/schemas.js';

/** Granite Cave v1: deep rock and old stones. */
export default {
  id: 'granite-cave',
  version: 1,
  name: 'Granite Cave',
  blurb: 'A cave of old stone where a collector of rare rocks waits.',
  stage: 'cave',
  palette: {
    sky: '#2a2620',
    horizon: '#4a4237',
    ground: '#8a7d68',
    accent: '#6fa8c9',
    ink: '#f3efe7',
  },
  overlays: [],
} satisfies LocationSource;
