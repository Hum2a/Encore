import type { LocationSource } from '../../src/registry/schemas.js';

/** Thrifty Megamart v1: an abandoned shop for the ghost exhibition. */
export default {
  id: 'megamart-trial',
  version: 1,
  name: 'Thrifty Megamart',
  blurb: 'An abandoned shop floor, the ghost trial under Gen 7 rules.',
  stage: 'arena',
  palette: {
    sky: '#3a2848',
    horizon: '#6a4878',
    ground: '#e4dce8',
    accent: '#c080b0',
    ink: '#160e1c',
  },
  overlays: [{ kind: 'fog', intensity: 'light', reducedMotion: 'hide' }],
} satisfies LocationSource;
