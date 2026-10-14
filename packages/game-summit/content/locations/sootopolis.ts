import type { LocationSource } from '../../src/registry/schemas.js';

/** Sootopolis v1: a city inside a crater lake. */
export default {
  id: 'sootopolis',
  version: 1,
  name: 'Sootopolis City',
  blurb: 'White stone and deep blue water at the bottom of a crater.',
  stage: 'sea',
  palette: {
    sky: '#7fb7d6',
    horizon: '#2f6f9a',
    ground: '#e9eef1',
    accent: '#1d4e89',
    ink: '#0f2236',
  },
  overlays: [],
} satisfies LocationSource;
