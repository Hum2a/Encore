import type { TextTable } from '../../../src/registry/schemas.js';

/** Gen 3 ability descriptions, Encore voice. ASCII hyphens only. */
export default {
  blaze: 'At 1/3 HP or less, its Fire moves hit 1.5x as hard.',
  chlorophyll: 'Doubles its Speed in harsh sunlight. Does nothing without sun.',
  clearbody: 'Other Pokémon cannot lower its stats. Blocks Intimidate.',
  effectspore:
    'A Pokémon that makes contact has a 1 in 10 chance to be poisoned, paralysed or put to sleep.',
  flashfire: 'Fire moves do nothing to it. Being hit by one powers up its own Fire moves by 1.5x.',
  guts: 'Attack rises by 1.5x while it has a status problem, and a burn does not halve it.',
  immunity: 'It cannot be poisoned.',
  innerfocus: 'It never flinches.',
  intimidate: "Lowers the opposing Pokémon's Attack by 1 stage when it enters battle.",
  keeneye: 'Its accuracy cannot be lowered.',
  levitate: 'Ground moves miss this Pokémon, and Spikes do not hurt it.',
  marvelscale: 'Defense rises by 1.5x while it has a status problem.',
  naturalcure: 'Its status problem is cured when it switches out.',
  overgrow: 'At 1/3 HP or less, its Grass moves hit 1.5x as hard.',
  purepower: 'Its Attack stat is doubled.',
  rockhead: 'It takes no recoil damage from moves like Double-Edge.',
  sandstream:
    'Starts a sandstorm on entry that lasts until other weather replaces it. Sand chips 1/16 HP each turn from anything not Rock, Ground or Steel.',
  static: 'A Pokémon that makes contact has a 1 in 3 chance to be paralysed.',
  sturdy: 'One-hit KO moves fail against it. In Gen 3 it does not help against other big hits.',
  swarm: 'At 1/3 HP or less, its Bug moves hit 1.5x as hard.',
  swiftswim: 'Doubles its Speed in rain. Does nothing without rain.',
  synchronize: 'If a foe burns, poisons or paralyses it, the foe gets the same status.',
  torrent: 'At 1/3 HP or less, its Water moves hit 1.5x as hard.',
  trace: "Copies the opposing Pokémon's ability when it enters battle.",
  voltabsorb: 'Electric moves heal it by 1/4 of its max HP instead of hurting it.',
  waterabsorb: 'Water moves heal it by 1/4 of its max HP instead of hurting it.',
} satisfies TextTable;
