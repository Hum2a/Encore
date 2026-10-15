import type { LocationSource } from '../../src/registry/schemas.js';
export default {
  id: 'wyndon-stadium',
  version: 1,
  name: 'Wyndon Stadium',
  blurb: 'An Encore exhibition inspired by Wyndon Stadium.',
  stage: 'arena',
  palette: {
    sky: '#d5e7ed',
    horizon: '#a8c4cf',
    ground: '#e6eadf',
    accent: '#46837b',
    ink: '#203933',
  },
  overlays: [],
} satisfies LocationSource;
