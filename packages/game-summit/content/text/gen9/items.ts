import type { TextTable } from '../../../src/registry/schemas.js';

/** Gen 9 item descriptions, Encore voice. ASCII hyphens only. */
export default {
  blacksludge: 'Heals a Poison holder by 1/16 each turn. Hurts anyone else.',
  choiceband: 'Attack is 1.5x, but the holder is locked into the first move it picks.',
  choicescarf: 'Speed is 1.5x, but the holder is locked into the first move it picks.',
  choicespecs: 'Sp. Atk is 1.5x, but the holder is locked into the first move it picks.',
  cornerstonemask: 'Held by Ogerpon. Its type becomes Rock.',
  hearthflamemask: 'Held by Ogerpon. Its type becomes Fire.',
  leftovers: 'Restores a sixteenth of maximum HP at the end of each turn.',
  lifeorb: 'Attacks are 1.3x stronger, and each one costs 1/10 of max HP.',
  wellspringmask: 'Held by Ogerpon. Its type becomes Water.',
} satisfies TextTable;
