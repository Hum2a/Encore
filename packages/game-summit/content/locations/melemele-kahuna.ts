import type { LocationSource } from '../../src/registry/schemas.js';

/** Melemele Kahuna v1: a sea ring for the fighting exhibition. */
export default {
  id: 'melemele-kahuna',
  version: 1,
  name: 'Melemele Kahuna',
  blurb: 'A sea ring on Melemele where the fighting kahuna stands, under Gen 7 rules.',
  stage: 'sea',
  palette: {
    sky: '#c8e4f4',
    horizon: '#3a78a0',
    ground: '#e8d8c4',
    accent: '#e09070',
    ink: '#142028',
  },
  overlays: [],
} satisfies LocationSource;
