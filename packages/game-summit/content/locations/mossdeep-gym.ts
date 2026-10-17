import type { LocationSource } from '../../src/registry/schemas.js';

/** Mossdeep Gym v1: a twin hall by the space centre. */
export default {
  id: 'mossdeep-gym',
  version: 1,
  name: 'Mossdeep Gym',
  blurb: 'A pale hall of two minds, still the psychic gym under Gen 3 rules.',
  stage: 'arena',
  palette: {
    sky: '#d4c8e8',
    horizon: '#5a4880',
    ground: '#e6e0f0',
    accent: '#8870b8',
    ink: '#1c1428',
  },
  overlays: [{ kind: 'fog', intensity: 'light', reducedMotion: 'hide' }],
} satisfies LocationSource;
