import type { TextTable } from '../../../src/registry/schemas.js';

/**
 * Gen 2 move descriptions, Encore voice. Special is split into Sp. Atk and
 * Sp. Def, and move category still follows type. ASCII hyphens only.
 */
export default {
  agility: 'Raises Speed by 2 stages.',
  crunch: 'A Dark bite. Dark is special in Gen 2, so this uses Sp. Atk.',
  crosschop: 'A Fighting chop with a high critical-hit ratio.',
  dragonbreath: 'A Dragon breath with a 30% chance to paralyse.',
  earthquake: 'A ground-shaking attack. Flying types are not hit.',
  explosion: 'The user faints to hit with enormous power.',
  extremespeed: 'A Normal hit that almost always goes first.',
  flamethrower: 'A stream of fire with a 10% chance to burn.',
  gigadrain: 'A Grass drain. Special, because Grass is a special type in Gen 2.',
  hypnosis: 'Puts the target to sleep. 60% accurate.',
  icebeam: 'A freezing ray with a 10% chance to freeze.',
  irontail: 'A Steel slam. 75% accurate. Steel is physical in Gen 2.',
  megahorn: 'A Bug horn. Bug is physical in Gen 2.',
  psychic: 'A telekinetic hit with a 10% chance to lower Sp. Def.',
  recover: 'Heals 1/2 of max HP. Fails at full HP.',
  rest: 'Restores all HP and cures status, then the user sleeps for 2 turns.',
  return: 'A Normal hit that is strongest at full happiness. Happiness defaults to full here.',
  rockslide: 'Hurls rocks. 90% accurate.',
  shadowball: 'A Ghost hit. Ghost is physical in Gen 2, so this uses Attack.',
  sleeppowder: 'Puts the target to sleep. 75% accurate.',
  steelwing: 'A Steel wing strike. Steel is physical in Gen 2.',
  surf: 'A big wave. Water is special in Gen 2.',
  swordsdance: 'Raises Attack by 2 stages.',
  thunderbolt: 'A strong electric blast with a 10% chance to paralyse.',
  thunderwave: 'Paralyses the target. Ground types are immune.',
  wingattack: 'A Flying strike. Flying is physical in Gen 2.',
} satisfies TextTable;
