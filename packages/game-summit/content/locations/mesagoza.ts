import type { LocationSource } from '../../src/registry/schemas.js';
export default {
  id: 'mesagoza',
  version: 1,
  name: 'Mesagoza',
  blurb: 'An Encore exhibition inspired by Mesagoza.',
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
