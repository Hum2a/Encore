import type { LocationSource } from '../../src/registry/schemas.js';

/** Mt. Silver v1 (Appendix A.3): night sky, snow layers, light snowfall. */
export default {
  id: 'mt-silver',
  version: 1,
  name: 'Mt. Silver',
  blurb: 'The summit past the last league. Thin air, deep snow and one trainer who never speaks.',
  stage: 'snow-peak',
  palette: {
    sky: '#1b2440',
    horizon: '#46557a',
    ground: '#e8eef5',
    accent: '#c8423b',
    ink: '#f4f6fa',
  },
  overlays: [{ kind: 'snowfall', intensity: 'light', reducedMotion: 'hide' }],
} satisfies LocationSource;
