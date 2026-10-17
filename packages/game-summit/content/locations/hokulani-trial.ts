import type { LocationSource } from '../../src/registry/schemas.js';

/** Hokulani v1: an observatory arena for the electric exhibition. */
export default {
  id: 'hokulani-trial',
  version: 1,
  name: 'Hokulani',
  blurb: 'An observatory arena, the electric trial under Gen 7 rules.',
  stage: 'arena',
  palette: {
    sky: '#d8e0f4',
    horizon: '#5060a0',
    ground: '#ece8f4',
    accent: '#f0d060',
    ink: '#161828',
  },
  overlays: [],
} satisfies LocationSource;
