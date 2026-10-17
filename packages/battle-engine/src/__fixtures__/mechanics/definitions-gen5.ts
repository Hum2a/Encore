/**
 * Gen 5 mechanics fixtures (test-only). Every ability, item and move the
 * Unova pool uses, on the simulator gen5 ruleset. Seeds are pinned in
 * goldens.json by `npm run summit:mechanics -- --update --only=gen5-`.
 * Expect lines were probed on gen5customgame; the search pins a seed where
 * those lines appear in order.
 */
import type { Action, BattleSet } from '../../types.js';
import { hits, moveOrder, ratio, type MechanicsDefinition } from './harness.js';

const mon = (species: string, moves: string[], extra: Partial<BattleSet> = {}): BattleSet => ({
  species,
  moves,
  ...extra,
});
const m = (idx: number): Action => ({ type: 'move', idx });
const P = (text: string) => new RegExp(`^${text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`);

const gen5 = (definition: Omit<MechanicsDefinition, 'ruleset'>): MechanicsDefinition => ({
  ruleset: 'gen5',
  ...definition,
});

interface MoveRow {
  id: string;
  name: string;
  user: string;
  target: string;
  actions: number;
  expect: string[];
}

const MOVES: MoveRow[] = [
  { id: "aerialace", name: "Aerial Ace", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Aerial Ace|p2a: Blissey"] },
  { id: "agility", name: "Agility", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Agility|p1a: Mew"] },
  { id: "airslash", name: "Air Slash", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Air Slash|p2a: Blissey"] },
  { id: "aquajet", name: "Aqua Jet", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Aqua Jet|p2a: Blissey"] },
  { id: "aquatail", name: "Aqua Tail", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Aqua Tail|p2a: Blissey"] },
  { id: "aurorabeam", name: "Aurora Beam", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Aurora Beam|p2a: Blissey"] },
  { id: "avalanche", name: "Avalanche", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Avalanche|p2a: Blissey"] },
  { id: "blizzard", name: "Blizzard", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Blizzard|p2a: Blissey"] },
  { id: "blueflare", name: "Blue Flare", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Blue Flare|p2a: Blissey"] },
  { id: "bodyslam", name: "Body Slam", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Body Slam|p2a: Blissey"] },
  { id: "bravebird", name: "Brave Bird", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Brave Bird|p2a: Blissey"] },
  { id: "brickbreak", name: "Brick Break", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Brick Break|p2a: Mew"] },
  { id: "brine", name: "Brine", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Brine|p2a: Blissey"] },
  { id: "bubblebeam", name: "Bubble Beam", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Bubble Beam|p2a: Blissey"] },
  { id: "bugbite", name: "Bug Bite", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Bug Bite|p2a: Blissey"] },
  { id: "bugbuzz", name: "Bug Buzz", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Bug Buzz|p2a: Blissey"] },
  { id: "bulkup", name: "Bulk Up", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Bulk Up|p1a: Mew"] },
  { id: "bulldoze", name: "Bulldoze", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Bulldoze|p2a: Blissey"] },
  { id: "calmmind", name: "Calm Mind", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Calm Mind|p1a: Mew"] },
  { id: "coil", name: "Coil", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Coil|p1a: Mew"] },
  { id: "covet", name: "Covet", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Covet|p2a: Blissey"] },
  { id: "crunch", name: "Crunch", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Crunch|p2a: Blissey"] },
  { id: "darkpulse", name: "Dark Pulse", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Dark Pulse|p2a: Blissey"] },
  { id: "discharge", name: "Discharge", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Discharge|p2a: Blissey"] },
  { id: "doubleedge", name: "Double-Edge", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Double-Edge|p2a: Blissey"] },
  { id: "dracometeor", name: "Draco Meteor", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Draco Meteor|p2a: Blissey"] },
  { id: "dragonclaw", name: "Dragon Claw", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Dragon Claw|p2a: Blissey"] },
  { id: "dragondance", name: "Dragon Dance", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Dragon Dance|p1a: Mew"] },
  { id: "dragonpulse", name: "Dragon Pulse", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Dragon Pulse|p2a: Blissey"] },
  { id: "dragontail", name: "Dragon Tail", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Dragon Tail|p2a: Blissey"] },
  { id: "drainpunch", name: "Drain Punch", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Drain Punch|p2a: Mew"] },
  { id: "drillrun", name: "Drill Run", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Drill Run|p2a: Blissey"] },
  { id: "earthpower", name: "Earth Power", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Earth Power|p2a: Blissey"] },
  { id: "earthquake", name: "Earthquake", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Earthquake|p2a: Blissey"] },
  { id: "energyball", name: "Energy Ball", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Energy Ball|p2a: Blissey"] },
  { id: "facade", name: "Facade", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Facade|p2a: Blissey"] },
  { id: "feintattack", name: "Feint Attack", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Feint Attack|p2a: Blissey"] },
  { id: "fireblast", name: "Fire Blast", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Fire Blast|p2a: Blissey"] },
  { id: "firepunch", name: "Fire Punch", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Fire Punch|p2a: Blissey"] },
  { id: "flameburst", name: "Flame Burst", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Flame Burst|p2a: Blissey"] },
  { id: "flamethrower", name: "Flamethrower", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Flamethrower|p2a: Blissey"] },
  { id: "flareblitz", name: "Flare Blitz", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Flare Blitz|p2a: Blissey"] },
  { id: "flashcannon", name: "Flash Cannon", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Flash Cannon|p2a: Blissey"] },
  { id: "focusblast", name: "Focus Blast", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Focus Blast|p2a: Mew|[miss]"] },
  { id: "foulplay", name: "Foul Play", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Foul Play|p2a: Blissey"] },
  { id: "fusionbolt", name: "Fusion Bolt", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Fusion Bolt|p2a: Blissey"] },
  { id: "geargrind", name: "Gear Grind", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Gear Grind|p2a: Blissey"] },
  { id: "gigadrain", name: "Giga Drain", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Giga Drain|p2a: Blissey"] },
  { id: "growth", name: "Growth", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Growth|p1a: Mew"] },
  { id: "hammerarm", name: "Hammer Arm", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Hammer Arm|p2a: Mew"] },
  { id: "headsmash", name: "Head Smash", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Head Smash|p2a: Blissey"] },
  { id: "heatwave", name: "Heat Wave", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Heat Wave|p2a: Blissey"] },
  { id: "hex", name: "Hex", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Hex|p2a: Mew"] },
  { id: "honeclaws", name: "Hone Claws", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Hone Claws|p1a: Mew"] },
  { id: "hornleech", name: "Horn Leech", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Horn Leech|p2a: Blissey"] },
  { id: "hurricane", name: "Hurricane", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Hurricane|p2a: Blissey"] },
  { id: "hydropump", name: "Hydro Pump", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Hydro Pump|p2a: Blissey"] },
  { id: "hyperfang", name: "Hyper Fang", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Hyper Fang|p2a: Blissey"] },
  { id: "hypervoice", name: "Hyper Voice", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Hyper Voice|p2a: Blissey"] },
  { id: "icebeam", name: "Ice Beam", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Ice Beam|p2a: Blissey"] },
  { id: "icepunch", name: "Ice Punch", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Ice Punch|p2a: Blissey"] },
  { id: "iciclecrash", name: "Icicle Crash", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Icicle Crash|p2a: Blissey"] },
  { id: "ironhead", name: "Iron Head", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Iron Head|p2a: Blissey"] },
  { id: "jumpkick", name: "Jump Kick", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Jump Kick|p2a: Mew"] },
  { id: "magicalleaf", name: "Magical Leaf", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Magical Leaf|p2a: Blissey"] },
  { id: "megadrain", name: "Mega Drain", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Mega Drain|p2a: Blissey"] },
  { id: "muddywater", name: "Muddy Water", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Muddy Water|p2a: Blissey"] },
  { id: "nastyplot", name: "Nasty Plot", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Nasty Plot|p1a: Mew"] },
  { id: "nightdaze", name: "Night Daze", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Night Daze|p2a: Blissey"] },
  { id: "nightslash", name: "Night Slash", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Night Slash|p2a: Blissey"] },
  { id: "ominouswind", name: "Ominous Wind", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Ominous Wind|p2a: Mew"] },
  { id: "overheat", name: "Overheat", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Overheat|p2a: Blissey"] },
  { id: "pluck", name: "Pluck", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Pluck|p2a: Blissey"] },
  { id: "poisonjab", name: "Poison Jab", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Poison Jab|p2a: Blissey"] },
  { id: "psybeam", name: "Psybeam", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Psybeam|p2a: Blissey"] },
  { id: "psychic", name: "Psychic", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Psychic|p2a: Blissey"] },
  { id: "psyshock", name: "Psyshock", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Psyshock|p2a: Blissey"] },
  { id: "quickattack", name: "Quick Attack", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Quick Attack|p2a: Blissey"] },
  { id: "quiverdance", name: "Quiver Dance", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Quiver Dance|p1a: Mew"] },
  { id: "retaliate", name: "Retaliate", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Retaliate|p2a: Blissey"] },
  { id: "rockclimb", name: "Rock Climb", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Rock Climb|p2a: Blissey"] },
  { id: "rockpolish", name: "Rock Polish", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Rock Polish|p1a: Mew"] },
  { id: "rockslide", name: "Rock Slide", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Rock Slide|p2a: Blissey"] },
  { id: "round", name: "Round", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Round|p2a: Blissey"] },
  { id: "sacredsword", name: "Sacred Sword", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Sacred Sword|p2a: Mew"] },
  { id: "scald", name: "Scald", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Scald|p2a: Blissey"] },
  { id: "searingshot", name: "Searing Shot", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Searing Shot|p2a: Blissey"] },
  { id: "secretsword", name: "Secret Sword", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Secret Sword|p2a: Mew"] },
  { id: "seedbomb", name: "Seed Bomb", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Seed Bomb|p2a: Blissey"] },
  { id: "shadowball", name: "Shadow Ball", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Shadow Ball|p2a: Mew"] },
  { id: "shadowpunch", name: "Shadow Punch", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Shadow Punch|p2a: Mew"] },
  { id: "shellsmash", name: "Shell Smash", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Shell Smash|p1a: Mew"] },
  { id: "shiftgear", name: "Shift Gear", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Shift Gear|p1a: Mew"] },
  { id: "signalbeam", name: "Signal Beam", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Signal Beam|p2a: Blissey"] },
  { id: "sludgebomb", name: "Sludge Bomb", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Sludge Bomb|p2a: Blissey"] },
  { id: "sludgewave", name: "Sludge Wave", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Sludge Wave|p2a: Blissey"] },
  { id: "snarl", name: "Snarl", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Snarl|p2a: Blissey"] },
  { id: "spark", name: "Spark", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Spark|p2a: Blissey"] },
  { id: "stoneedge", name: "Stone Edge", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Stone Edge|p2a: Blissey"] },
  { id: "strength", name: "Strength", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Strength|p2a: Blissey"] },
  { id: "suckerpunch", name: "Sucker Punch", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Sucker Punch||[still]"] },
  { id: "superpower", name: "Superpower", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Superpower|p2a: Mew"] },
  { id: "surf", name: "Surf", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Surf|p2a: Blissey"] },
  { id: "swordsdance", name: "Swords Dance", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Swords Dance|p1a: Mew"] },
  { id: "thunder", name: "Thunder", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Thunder|p2a: Blissey"] },
  { id: "thunderbolt", name: "Thunderbolt", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Thunderbolt|p2a: Blissey"] },
  { id: "thunderpunch", name: "Thunder Punch", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Thunder Punch|p2a: Blissey"] },
  { id: "uproar", name: "Uproar", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Uproar|p2a: Blissey"] },
  { id: "venoshock", name: "Venoshock", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Venoshock|p2a: Blissey"] },
  { id: "visegrip", name: "Vise Grip", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Vise Grip|p2a: Blissey"] },
  { id: "vitalthrow", name: "Vital Throw", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Vital Throw|p2a: Mew"] },
  { id: "voltswitch", name: "Volt Switch", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Volt Switch|p2a: Blissey"] },
  { id: "wakeupslap", name: "Wake-Up Slap", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Wake-Up Slap|p2a: Mew"] },
  { id: "waterfall", name: "Waterfall", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Waterfall|p2a: Blissey"] },
  { id: "waterspout", name: "Water Spout", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Water Spout|p2a: Blissey"] },
  { id: "wildcharge", name: "Wild Charge", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|Wild Charge|p2a: Blissey"] },
  { id: "xscissor", name: "X-Scissor", user: "Mew", target: "Blissey", actions: 1, expect: ["|move|p1a: Mew|X-Scissor|p2a: Blissey"] },
];

interface AbilityRow {
  id: string;
  species: string;
  ability: string;
  move: string;
  target: string;
  actions: number;
  expect: string[];
}

const ABILITIES: AbilityRow[] = [
  { id: "adaptability", species: "Basculin", ability: "Adaptability", move: "Waterfall", target: "Blissey", actions: 1, expect: ["|move|p1a: Basculin|Waterfall|p2a: Blissey"] },
  { id: "bigpecks", species: "Mandibuzz", ability: "Big Pecks", move: "Brave Bird", target: "Blissey", actions: 1, expect: ["|move|p1a: Mandibuzz|Brave Bird|p2a: Blissey"] },
  { id: "blaze", species: "Emboar", ability: "Blaze", move: "Flare Blitz", target: "Blissey", actions: 1, expect: ["|move|p1a: Emboar|Flare Blitz|p2a: Blissey"] },
  { id: "chlorophyll", species: "Leavanny", ability: "Chlorophyll", move: "Seed Bomb", target: "Blissey", actions: 1, expect: ["|move|p1a: Leavanny|Seed Bomb|p2a: Blissey"] },
  { id: "compoundeyes", species: "Galvantula", ability: "Compound Eyes", move: "Thunderbolt", target: "Blissey", actions: 1, expect: ["|move|p1a: Galvantula|Thunderbolt|p2a: Blissey","|debug|compoundeyes - enhancing accuracy"] },
  { id: "defeatist", species: "Archeops", ability: "Defeatist", move: "Stone Edge", target: "Blissey", actions: 1, expect: ["|move|p1a: Archeops|Stone Edge|p2a: Blissey"] },
  { id: "defiant", species: "Bisharp", ability: "Defiant", move: "Sucker Punch", target: "Blissey", actions: 1, expect: ["|move|p1a: Bisharp|Sucker Punch||[still]"] },
  { id: "download", species: "Genesect", ability: "Download", move: "Bug Buzz", target: "Blissey", actions: 1, expect: ["|-ability|p1a: Genesect|Download|boost","|move|p1a: Genesect|Bug Buzz|p2a: Blissey"] },
  { id: "flamebody", species: "Volcarona", ability: "Flame Body", move: "Fire Blast", target: "Blissey", actions: 1, expect: ["|move|p1a: Volcarona|Fire Blast|p2a: Blissey"] },
  { id: "flashfire", species: "Chandelure", ability: "Flash Fire", move: "Fire Blast", target: "Blissey", actions: 1, expect: ["|move|p1a: Chandelure|Fire Blast|p2a: Blissey"] },
  { id: "forewarn", species: "Musharna", ability: "Forewarn", move: "Psychic", target: "Blissey", actions: 1, expect: ["|move|p1a: Musharna|Psychic|p2a: Blissey"] },
  { id: "frisk", species: "Gothitelle", ability: "Frisk", move: "Psychic", target: "Blissey", actions: 1, expect: ["|move|p1a: Gothitelle|Psychic|p2a: Blissey"] },
  { id: "gluttony", species: "Simipour", ability: "Gluttony", move: "Surf", target: "Blissey", actions: 1, expect: ["|move|p1a: Simipour|Surf|p2a: Blissey"] },
  { id: "icebody", species: "Vanilluxe", ability: "Ice Body", move: "Ice Beam", target: "Blissey", actions: 1, expect: ["|move|p1a: Vanilluxe|Ice Beam|p2a: Blissey"] },
  { id: "illuminate", species: "Watchog", ability: "Illuminate", move: "Facade", target: "Blissey", actions: 1, expect: ["|move|p1a: Watchog|Facade|p2a: Blissey"] },
  { id: "illusion", species: "Zoroark", ability: "Illusion", move: "Night Daze", target: "Blissey", actions: 1, expect: ["|move|p1a: Zoroark|Night Daze|p2a: Blissey"] },
  { id: "intimidate", species: "Krookodile", ability: "Intimidate", move: "Foul Play", target: "Blissey", actions: 1, expect: ["|-ability|p1a: Krookodile|Intimidate|boost","|move|p1a: Krookodile|Foul Play|p2a: Blissey"] },
  { id: "ironbarbs", species: "Ferrothorn", ability: "Iron Barbs", move: "Iron Head", target: "Blissey", actions: 1, expect: ["|move|p1a: Ferrothorn|Iron Head|p2a: Blissey"] },
  { id: "ironfist", species: "Golurk", ability: "Iron Fist", move: "Superpower", target: "Mew", actions: 1, expect: ["|move|p1a: Golurk|Superpower|p2a: Mew"] },
  { id: "justified", species: "Cobalion", ability: "Justified", move: "Focus Blast", target: "Mew", actions: 1, expect: ["|move|p1a: Cobalion|Focus Blast|p2a: Mew"] },
  { id: "keeneye", species: "Swanna", ability: "Keen Eye", move: "Surf", target: "Blissey", actions: 1, expect: ["|move|p1a: Swanna|Surf|p2a: Blissey"] },
  { id: "levitate", species: "Cryogonal", ability: "Levitate", move: "Ice Beam", target: "Blissey", actions: 1, expect: ["|move|p1a: Cryogonal|Ice Beam|p2a: Blissey"] },
  { id: "lightningrod", species: "Zebstrika", ability: "Lightning Rod", move: "Double-Edge", target: "Blissey", actions: 1, expect: ["|move|p1a: Zebstrika|Double-Edge|p2a: Blissey"] },
  { id: "magicguard", species: "Sigilyph", ability: "Magic Guard", move: "Psyshock", target: "Blissey", actions: 1, expect: ["|move|p1a: Sigilyph|Psyshock|p2a: Blissey"] },
  { id: "moldbreaker", species: "Haxorus", ability: "Mold Breaker", move: "Superpower", target: "Mew", actions: 1, expect: ["|-ability|p1a: Haxorus|Mold Breaker","|move|p1a: Haxorus|Superpower|p2a: Mew"] },
  { id: "motordrive", species: "Emolga", ability: "Motor Drive", move: "Thunderbolt", target: "Blissey", actions: 1, expect: ["|move|p1a: Emolga|Thunderbolt|p2a: Blissey"] },
  { id: "mummy", species: "Cofagrigus", ability: "Mummy", move: "Ominous Wind", target: "Mew", actions: 1, expect: ["|move|p1a: Cofagrigus|Ominous Wind|p2a: Mew"] },
  { id: "overgrow", species: "Serperior", ability: "Overgrow", move: "Energy Ball", target: "Blissey", actions: 1, expect: ["|move|p1a: Serperior|Energy Ball|p2a: Blissey"] },
  { id: "plus", species: "Klinklang", ability: "Plus", move: "Gear Grind", target: "Blissey", actions: 1, expect: ["|move|p1a: Klinklang|Gear Grind|p2a: Blissey"] },
  { id: "poisonpoint", species: "Scolipede", ability: "Poison Point", move: "Poison Jab", target: "Blissey", actions: 1, expect: ["|move|p1a: Scolipede|Poison Jab|p2a: Blissey"] },
  { id: "prankster", species: "Liepard", ability: "Prankster", move: "Hyper Voice", target: "Blissey", actions: 1, expect: ["|move|p1a: Liepard|Hyper Voice|p2a: Blissey"] },
  { id: "pressure", species: "Kyurem", ability: "Pressure", move: "Draco Meteor", target: "Blissey", actions: 1, expect: ["|-ability|p1a: Kyurem|Pressure","|move|p1a: Kyurem|Draco Meteor|p2a: Blissey"] },
  { id: "regenerator", species: "Alomomola", ability: "Regenerator", move: "Waterfall", target: "Blissey", actions: 1, expect: ["|move|p1a: Alomomola|Waterfall|p2a: Blissey"] },
  { id: "sandrush", species: "Excadrill", ability: "Sand Rush", move: "Iron Head", target: "Blissey", actions: 1, expect: ["|move|p1a: Excadrill|Iron Head|p2a: Blissey"] },
  { id: "sapsipper", species: "Bouffalant", ability: "Sap Sipper", move: "Strength", target: "Blissey", actions: 1, expect: ["|move|p1a: Bouffalant|Strength|p2a: Blissey"] },
  { id: "serenegrace", species: "Meloetta", ability: "Serene Grace", move: "Psychic", target: "Blissey", actions: 1, expect: ["|move|p1a: Meloetta|Psychic|p2a: Blissey"] },
  { id: "sheerforce", species: "Braviary", ability: "Sheer Force", move: "Strength", target: "Blissey", actions: 1, expect: ["|move|p1a: Braviary|Strength|p2a: Blissey"] },
  { id: "static", species: "Stunfisk", ability: "Static", move: "Thunderbolt", target: "Blissey", actions: 1, expect: ["|move|p1a: Stunfisk|Thunderbolt|p2a: Blissey"] },
  { id: "stench", species: "Garbodor", ability: "Stench", move: "Body Slam", target: "Blissey", actions: 1, expect: ["|debug|Adding Stench flinch","|move|p1a: Garbodor|Body Slam|p2a: Blissey"] },
  { id: "sturdy", species: "Crustle", ability: "Sturdy", move: "X-Scissor", target: "Blissey", actions: 1, expect: ["|move|p1a: Crustle|X-Scissor|p2a: Blissey"] },
  { id: "swarm", species: "Durant", ability: "Swarm", move: "Superpower", target: "Mew", actions: 1, expect: ["|move|p1a: Durant|Superpower|p2a: Mew"] },
  { id: "swiftswim", species: "Beartic", ability: "Swift Swim", move: "Ice Punch", target: "Blissey", actions: 1, expect: ["|move|p1a: Beartic|Ice Punch|p2a: Blissey"] },
  { id: "technician", species: "Cinccino", ability: "Technician", move: "Facade", target: "Blissey", actions: 1, expect: ["|move|p1a: Cinccino|Facade|p2a: Blissey"] },
  { id: "telepathy", species: "Beheeyem", ability: "Telepathy", move: "Psyshock", target: "Blissey", actions: 1, expect: ["|move|p1a: Beheeyem|Psyshock|p2a: Blissey"] },
  { id: "teravolt", species: "Zekrom", ability: "Teravolt", move: "Fusion Bolt", target: "Blissey", actions: 1, expect: ["|-ability|p1a: Zekrom|Teravolt","|move|p1a: Zekrom|Fusion Bolt|p2a: Blissey"] },
  { id: "torrent", species: "Samurott", ability: "Torrent", move: "Hydro Pump", target: "Blissey", actions: 1, expect: ["|move|p1a: Samurott|Hydro Pump|p2a: Blissey"] },
  { id: "turboblaze", species: "Reshiram", ability: "Turboblaze", move: "Draco Meteor", target: "Blissey", actions: 1, expect: ["|-ability|p1a: Reshiram|Turboblaze","|move|p1a: Reshiram|Draco Meteor|p2a: Blissey"] },
  { id: "unaware", species: "Swoobat", ability: "Unaware", move: "Psychic", target: "Blissey", actions: 1, expect: ["|move|p1a: Swoobat|Psychic|p2a: Blissey"] },
  { id: "unburden", species: "Accelgor", ability: "Unburden", move: "Bug Buzz", target: "Blissey", actions: 1, expect: ["|move|p1a: Accelgor|Bug Buzz|p2a: Blissey"] },
  { id: "victorystar", species: "Victini", ability: "Victory Star", move: "Overheat", target: "Blissey", actions: 1, expect: ["|move|p1a: Victini|Overheat|p2a: Blissey"] },
  { id: "waterabsorb", species: "Jellicent", ability: "Water Absorb", move: "Water Spout", target: "Blissey", actions: 1, expect: ["|move|p1a: Jellicent|Water Spout|p2a: Blissey"] },
];

export function createGen5Mechanics(): MechanicsDefinition[] {
  const moves = MOVES.map((row) =>
    gen5({
      id: `gen5-move-${row.id}`,
      covers: [`gen5/move:${row.id}`],
      note: `${row.name} executes under Gen 5 rules.`,
      sides: {
        p1: [mon(row.user, [row.name])],
        p2: [mon(row.target, ['Splash'])],
      },
      actions: Array.from({ length: row.actions }, () => m(0)),
      expect: row.expect.map((line) => P(line)),
    }),
  );
  const abilities = ABILITIES.map((row) =>
    gen5({
      id: `gen5-ability-${row.id}`,
      covers: [`gen5/ability:${row.id}`],
      note: `${row.ability} is on the field when ${row.species} moves, under Gen 5 rules.`,
      sides: {
        p1: [mon(row.species, [row.move], { ability: row.ability })],
        p2: [mon(row.target, ['Splash'])],
      },
      actions: Array.from({ length: row.actions }, () => m(0)),
      expect: row.expect.map((line) => P(line)),
    }),
  );
  const items: MechanicsDefinition[] = [
    gen5({
      id: 'gen5-item-leftovers',
      covers: ['gen5/item:leftovers'],
      note: 'Leftovers restores HP at the end of the turn.',
      sides: {
        p1: [mon('Snorlax', ['Splash'], { item: 'Leftovers' })],
        p2: [mon('Mew', ['Seismic Toss'])],
      },
      actions: [m(0)],
      expect: [P('|-heal|p1a: Snorlax|')],
    }),
    gen5({
      id: 'gen5-item-lifeorb',
      covers: ['gen5/item:lifeorb'],
      note: 'Life Orb boosts the hit and chips the holder.',
      sides: {
        p1: [mon('Mew', ['Tackle'], { item: 'Life Orb' })],
        p2: [mon('Blissey', ['Splash'])],
      },
      actions: [m(0)],
      expect: [P('|move|p1a: Mew|Tackle|p2a: Blissey'), P('|-damage|p1a: Mew|')],
    }),
    gen5({
      id: 'gen5-item-choiceband',
      covers: ['gen5/item:choiceband'],
      note: 'Choice Band multiplies Attack by 1.5.',
      sides: {
        p1: [mon('Mew', ['Tackle'], { item: 'Choice Band' })],
        p2: [mon('Blissey', ['Splash'])],
      },
      variant: {
        p1: [mon('Mew', ['Tackle'])],
        p2: [mon('Blissey', ['Splash'])],
      },
      actions: [m(0)],
      expect: [P('|move|p1a: Mew|Tackle|p2a: Blissey'), P('|-damage|p2a: Blissey|')],
      absent: [/^\|-crit\|/],
      check: (main, variant) => {
        const scored = ratio(hits(main, 'p2a: Blissey')[0]!, hits(variant!, 'p2a: Blissey')[0]!);
        return scored >= 1.4 ? null : `Choice Band ratio ${scored}`;
      },
    }),
    gen5({
      id: 'gen5-item-choicespecs',
      covers: ['gen5/item:choicespecs'],
      note: 'Choice Specs multiplies Sp. Atk by 1.5.',
      sides: {
        p1: [mon('Mew', ['Swift'], { item: 'Choice Specs' })],
        p2: [mon('Blissey', ['Splash'])],
      },
      variant: {
        p1: [mon('Mew', ['Swift'])],
        p2: [mon('Blissey', ['Splash'])],
      },
      actions: [m(0)],
      expect: [P('|move|p1a: Mew|Swift|p2a: Blissey'), P('|-damage|p2a: Blissey|')],
      absent: [/^\|-crit\|/],
      check: (main, variant) => {
        const scored = ratio(hits(main, 'p2a: Blissey')[0]!, hits(variant!, 'p2a: Blissey')[0]!);
        return scored >= 1.4 ? null : `Choice Specs ratio ${scored}`;
      },
    }),
    gen5({
      id: 'gen5-item-choicescarf',
      covers: ['gen5/item:choicescarf'],
      note: 'Choice Scarf multiplies Speed by 1.5, so Mew moves before Jolteon.',
      sides: {
        p1: [mon('Mew', ['Tackle'], { item: 'Choice Scarf' })],
        p2: [mon('Jolteon', ['Tackle'])],
      },
      variant: {
        p1: [mon('Mew', ['Tackle'])],
        p2: [mon('Jolteon', ['Tackle'])],
      },
      actions: [m(0)],
      expect: [P('|move|p1a: Mew|Tackle|')],
      check: (main, variant) => {
        if (moveOrder(main, 1)[0] !== 'p1a: Mew') return 'Choice Scarf should move first';
        if (moveOrder(variant!, 1)[0] !== 'p2a: Jolteon') return 'Mew without Scarf should move second';
        return null;
      },
    }),
    gen5({
      id: 'gen5-item-blacksludge',
      covers: ['gen5/item:blacksludge'],
      note: 'Black Sludge heals a Poison holder at the end of the turn.',
      sides: {
        p1: [mon('Amoonguss', ['Splash'], { ability: 'Regenerator', item: 'Black Sludge' })],
        p2: [mon('Mew', ['Seismic Toss'])],
      },
      actions: [m(0)],
      expect: [P('|-heal|p1a: Amoonguss|')],
    }),
  ];
  return [...moves, ...abilities, ...items];
}
