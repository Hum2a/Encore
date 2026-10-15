import type { TextTable } from '../../../src/registry/schemas.js';

/** Gen 3 item descriptions, Encore voice. ASCII hyphens only. */
export default {
  sitrusberry: 'Restores 30 HP once, when HP drops to half or below (Gen 3).',
  charcoal: 'Fire moves hit 1.1x as hard.',
  chestoberry: 'Cures sleep once when the holder is put to sleep.',
  choiceband:
    'Attack is 1.5x, but the holder is locked into the first move it picks until it switches out.',
  leftovers: 'Restores 1/16 of max HP at the end of every turn.',
  lightball: "Doubles Pikachu's Sp. Atk. In Gen 3 it does not boost Attack.",
  magnet: 'Electric moves hit 1.1x as hard.',
  miracleseed: 'Grass moves hit 1.1x as hard.',
  twistedspoon: 'Psychic moves hit 1.1x as hard.',
} satisfies TextTable;
