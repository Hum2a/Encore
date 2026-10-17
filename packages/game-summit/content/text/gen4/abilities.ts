import type { TextTable } from '../../../src/registry/schemas.js';

/** Gen 4 ability descriptions, Encore voice. ASCII hyphens only. */
export default {
  adaptability: 'Same-type moves get a x2 boost instead of x1.5.',
  blaze: 'Fire moves get 1.5x stronger when HP is at 1/3 or below.',
  clearbody: 'Other Pokémon cannot lower its stats.',
  innerfocus: 'Never flinches.',
  intimidate: "Lowers the foe's Attack by 1 stage on entry.",
  levitate: 'Floats: Ground moves miss, Spikes and Toxic Spikes do not hurt.',
  marvelscale: 'Defense is 1.5x while it has a status condition.',
  motordrive: 'Electric moves do nothing to it and raise its Speed by 1 stage instead.',
  naturalcure: 'Its status condition is cured when it switches out.',
  oblivious: 'Cannot be infatuated.',
  overgrow: 'At 1/3 HP or less, its Grass moves hit 1.5x as hard.',
  poisonheal: 'Poison heals it by 1/8 of max HP each turn instead of hurting it.',
  pressure: 'Moves aimed at it use 2 PP instead of 1.',
  sandstream: 'Whips up a sandstorm on entry that lasts until another weather replaces it.',
  sandveil: 'Raises evasion in a sandstorm and takes no sandstorm damage.',
  serenegrace: "Doubles the chance of its moves' added effects.",
  snowwarning: 'Summons hail on entry that lasts until another weather replaces it.',
  superluck: 'Its critical-hit ratio is one stage higher.',
  technician: 'Moves of 60 base power or less get 1.5x stronger.',
  torrent: 'Water moves get 1.5x stronger when HP is at 1/3 or below.',
} satisfies TextTable;
