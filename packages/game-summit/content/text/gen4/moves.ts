import type { TextTable } from '../../../src/registry/schemas.js';

/**
 * Gen 4 move descriptions, Encore voice. From Gen 4 every move has its own
 * physical or special category, which the UI shows next to each move.
 * ASCII hyphens only.
 */
export default {
  airslash: 'A blade of air with a 30% chance to make the target flinch.',
  aurasphere: 'A blast of aura that never misses.',
  brickbreak: 'A chop that also shatters Reflect and Light Screen on the target side.',
  blizzard: 'A howling storm with a 10% chance to freeze. Never misses in hail.',
  bravebird: 'A reckless dive. The user takes 1/3 of the damage dealt as recoil.',
  bulletpunch: 'A fast steel punch that goes before most moves (+1 priority).',
  calmmind: 'Raises Sp. Atk and Sp. Def by 1 stage each.',
  closecombat: "An all-out attack that lowers the user's Defense and Sp. Def by 1 stage.",
  crunch: 'A biting attack with a 20% chance to lower Defense by 1 stage.',
  dragonclaw: 'A slash with sharp claws. No added effect.',
  dragondance: 'Raises Attack and Speed by 1 stage each.',
  dragonpulse: 'A shock wave from the mouth. No added effect.',
  earthquake: 'A ground-shaking attack. Flying types and Levitate users are not hit.',
  explosion: 'The user faints to hit with enormous power, halving the target Defense for the hit.',
  extremespeed: 'A blindingly fast charge that goes before most moves (+1 priority).',
  flareblitz:
    'A fiery charge with a 10% chance to burn. The user takes 1/3 of the damage dealt as recoil.',
  flashcannon: 'A burst of light with a 10% chance to lower Sp. Def by 1 stage.',
  focusblast: 'A focused blast with a 10% chance to lower Sp. Def by 1 stage. 70% accurate.',
  hypnosis: 'Puts the target to sleep. 60% accurate.',
  icebeam: 'A freezing ray with a 10% chance to freeze.',
  icepunch: 'An icy punch with a 10% chance to freeze.',
  iceshard: 'Flings ice that goes before most moves (+1 priority).',
  leafstorm: "A storm of leaves that lowers the user's Sp. Atk by 2 stages.",
  machpunch: 'A fast punch that goes before most moves (+1 priority).',
  meteormash: "A meteor punch with a 20% chance to raise the user's Attack. 85% accurate.",
  nightslash: 'A slash with a high critical-hit ratio.',
  recover: 'Heals 1/2 of max HP.',
  roost: 'Heals 1/2 of max HP. A Flying user loses its Flying type until the turn ends.',
  seedbomb: 'Hard-shelled seeds rain down. No added effect.',
  seismictoss: "Deals damage equal to the user's level, whatever the type matchup.",
  shadowball: 'A shadowy blob with a 20% chance to lower Sp. Def by 1 stage. Special from Gen 4.',
  sleeppowder: 'Puts the target to sleep. 75% accurate.',
  sludgebomb: 'Hurls sludge with a 30% chance to poison.',
  softboiled: 'Heals 1/2 of max HP.',
  spore: 'Puts the target to sleep. Never misses.',
  stealthrock:
    'Scatters pointed stones that hurt each foe that switches in, more for those weak to Rock.',
  stoneedge: 'Stabs with sharp stones. High critical-hit ratio; 80% accurate.',
  suckerpunch:
    'Strikes first (+1 priority), but only if the target is about to use an attacking move.',
  superpower: "A powerful attack that lowers the user's Attack and Defense by 1 stage.",
  surf: 'A big wave. No added effect.',
  swordsdance: 'Raises Attack by 2 stages.',
  thunderbolt: 'A strong electric blast with a 10% chance to paralyse.',
  thunderpunch: 'An electric punch with a 10% chance to paralyse.',
  thunderwave: 'Paralyses the target. Ground types are immune.',
  toxic: 'Badly poisons the target: the damage grows each turn.',
  triattack: 'Three beams with a 20% chance to burn, paralyse or freeze.',
  waterfall: 'A charge up a waterfall with a 20% chance to make the target flinch.',
  willowisp: 'Burns the target, halving its Attack. 75% accurate.',
  xscissor: 'Slashes with crossed scythes. No added effect.',
} satisfies TextTable;
