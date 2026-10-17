import type { LocationSource } from '../../src/registry/schemas.js';

/** Mahogany Gym v1: a cold hall in the mountains. */
export default {
  id: 'mahogany-gym',
  version: 1,
  name: 'Mahogany Gym',
  blurb: 'A cold hall where ice and ground share the floor.',
  stage: 'snow-peak',
  palette: {
    sky: '#c5d4e0',
    horizon: '#6a8498',
    ground: '#e8eef2',
    accent: '#7eb0d0',
    ink: '#142028',
  },
  overlays: [{ kind: 'snowfall', intensity: 'light', reducedMotion: 'hide' }],
} satisfies LocationSource;
