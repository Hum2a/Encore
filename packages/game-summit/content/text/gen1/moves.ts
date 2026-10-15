import type { TextTable } from '../../../src/registry/schemas.js';

/**
 * Gen 1 move descriptions, Encore voice. Gen 1 has one Special stat (it is
 * both special attack and special defence) and splits moves into physical
 * and special by type. ASCII hyphens only.
 */
export default {
  agility: 'Raises Speed by 2 stages.',
  amnesia: 'Raises Special by 2 stages. In Gen 1 that powers up special attacks and special bulk.',
  blizzard: 'A howling storm with a 10% chance to freeze. 90% accurate in Gen 1.',
  bodyslam:
    'A full-body tackle with a 30% chance to paralyse. In Gen 1 it cannot paralyse Normal types.',
  bubblebeam: 'A spray of bubbles with a 1 in 3 chance to lower Speed by 1 stage.',
  confuseray: 'Confuses the target. Confused Pokémon may hurt themselves instead of moving.',
  doublekick: 'Kicks twice in one turn.',
  drillpeck: 'A spinning peck. No added effect.',
  earthquake: 'A ground-shaking attack. Flying types are not hit.',
  explosion: 'The user faints to hit with enormous power, halving the target Defense for the hit.',
  fireblast: 'A blast of fire with a 30% chance to burn. 85% accurate.',
  hyperbeam:
    'Huge power, then a turn to recharge. In Gen 1 there is no recharge if it knocks the target out.',
  hypnosis: 'Puts the target to sleep. 60% accurate.',
  icebeam: 'A freezing ray with a 10% chance to freeze.',
  lovelykiss: 'Puts the target to sleep. 75% accurate.',
  nightshade: "Deals damage equal to the user's level.",
  psychic: 'A telekinetic attack with a 1 in 3 chance to lower Special by 1 stage.',
  razorleaf: 'Sharp leaves with a high critical-hit ratio. 95% accurate.',
  recover: 'Heals 1/2 of max HP. Fails at full HP.',
  rest: 'Restores all HP and cures status, then the user sleeps for 2 turns.',
  rockslide: 'Hurls large rocks. 90% accurate; no flinch in Gen 1.',
  seismictoss: "Deals damage equal to the user's level, whatever the type matchup.",
  selfdestruct: 'The user faints to hit hard, halving the target Defense for the hit.',
  slash: 'A slash with a high critical-hit ratio.',
  sleeppowder: 'Puts the target to sleep. 75% accurate.',
  softboiled: 'Heals 1/2 of max HP. Fails at full HP.',
  stunspore: 'Paralyses the target. 75% accurate.',
  substitute: 'Spends 1/4 of max HP to make a decoy that takes hits until it breaks.',
  surf: 'A big wave. No added effect.',
  swordsdance: 'Raises Attack by 2 stages.',
  thunderbolt: 'A strong electric blast with a 10% chance to paralyse.',
  thunderwave: 'Paralyses the target. Ground types are immune.',
} satisfies TextTable;
