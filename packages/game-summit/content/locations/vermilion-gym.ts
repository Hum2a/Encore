import type { LocationSource } from '../../src/registry/schemas.js';

/** Vermilion Gym v1: an electric lock maze. */
export default {
  id: 'vermilion-gym',
  version: 1,
  name: 'Vermilion Gym',
  blurb: 'A humming hall of switches, bins, and a very fast electric team.',
  stage: 'arena',
  palette: {
    sky: '#3a3424',
    horizon: '#6a5a32',
    ground: '#e6d7a8',
    accent: '#e2b43a',
    ink: '#1c160c',
  },
  overlays: [],
} satisfies LocationSource;
