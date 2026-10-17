import type { LocationSource } from '../../src/registry/schemas.js';

/** Stow-on-Side Gym v1: one mural cave for the fighting and ghost exhibitions. */
export default {
  id: 'stow-on-side-gym',
  version: 1,
  name: 'Stow-on-Side Gym',
  blurb: 'A mural cave on the Galar road, shared by the fighting and ghost exhibitions.',
  stage: 'cave',
  palette: {
    sky: '#c4b8c8',
    horizon: '#5a4868',
    ground: '#e4dce6',
    accent: '#8870a0',
    ink: '#1a1420',
  },
  overlays: [],
} satisfies LocationSource;
