import type { LocationSource } from '../../src/registry/schemas.js';

/** Cabo Poco v1: a cliff meadow on the Paldea coast. */
export default {
  id: 'cabo-poco',
  version: 1,
  name: 'Cabo Poco',
  blurb: 'A cliff meadow above the Paldea coast, the first field under Gen 9 rules.',
  stage: 'meadow',
  palette: {
    sky: '#c5e4f4',
    horizon: '#3d7d92',
    ground: '#d7e8c8',
    accent: '#e2a15c',
    ink: '#1a2820',
  },
  overlays: [],
} satisfies LocationSource;
