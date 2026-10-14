import type { LocationSource } from '../../src/registry/schemas.js';

/** Dragon's Den v1: a still pool inside a dark cave. */
export default {
  id: 'dragons-den',
  version: 1,
  name: "Dragon's Den",
  blurb: 'A shrine on a dark lake where dragon tamers are tested.',
  stage: 'cave',
  palette: {
    sky: '#141c2b',
    horizon: '#2b3d55',
    ground: '#3d5a6e',
    accent: '#d1a23a',
    ink: '#eaf1f7',
  },
  overlays: [{ kind: 'fog', intensity: 'light', reducedMotion: 'static' }],
} satisfies LocationSource;
