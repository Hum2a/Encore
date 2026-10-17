/**
 * Paldea pool mechanics fixtures (test-only). Covers Gen 9 keys the world tour
 * fixtures do not already prove. Seeds are pinned by
 * `npm run summit:mechanics -- --update --only=gen9-paldea-`.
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

const gen9 = (definition: Omit<MechanicsDefinition, 'ruleset'>): MechanicsDefinition => ({
  ruleset: 'gen9',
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
  { id: "airslash", name: "Air Slash", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Air Slash|p2a: Mew"] },
  { id: "aquajet", name: "Aqua Jet", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Aqua Jet|p2a: Mew"] },
  { id: "aquastep", name: "Aqua Step", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Aqua Step|p2a: Mew"] },
  { id: "aquatail", name: "Aqua Tail", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Aqua Tail|p2a: Mew"] },
  { id: "bitterblade", name: "Bitter Blade", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Bitter Blade|p2a: Mew"] },
  { id: "blizzard", name: "Blizzard", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Blizzard|p2a: Mew"] },
  { id: "bodypress", name: "Body Press", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Body Press|p2a: Mew"] },
  { id: "bodyslam", name: "Body Slam", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Body Slam|p2a: Mew"] },
  { id: "bravebird", name: "Brave Bird", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Brave Bird|p2a: Mew"] },
  { id: "brickbreak", name: "Brick Break", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Brick Break|p2a: Mew"] },
  { id: "bugbuzz", name: "Bug Buzz", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Bug Buzz|p2a: Mew"] },
  { id: "bulkup", name: "Bulk Up", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Bulk Up|p1a: Mew"] },
  { id: "calmmind", name: "Calm Mind", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Calm Mind|p1a: Mew"] },
  { id: "closecombat", name: "Close Combat", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Close Combat|p2a: Mew"] },
  { id: "coil", name: "Coil", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Coil|p1a: Mew"] },
  { id: "collisioncourse", name: "Collision Course", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Collision Course|p2a: Mew"] },
  { id: "crosschop", name: "Cross Chop", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Cross Chop|p2a: Mew"] },
  { id: "crunch", name: "Crunch", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Crunch|p2a: Mew"] },
  { id: "darkpulse", name: "Dark Pulse", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Dark Pulse|p2a: Mew"] },
  { id: "dazzlinggleam", name: "Dazzling Gleam", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Dazzling Gleam|p2a: Mew"] },
  { id: "discharge", name: "Discharge", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Discharge|p2a: Mew"] },
  { id: "doubleedge", name: "Double-Edge", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Double-Edge|p2a: Mew"] },
  { id: "doubleshock", name: "Double Shock", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Double Shock||[still]"] },
  { id: "dracometeor", name: "Draco Meteor", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Draco Meteor|p2a: Mew"] },
  { id: "dragonclaw", name: "Dragon Claw", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Dragon Claw|p2a: Mew"] },
  { id: "dragondance", name: "Dragon Dance", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Dragon Dance|p1a: Mew"] },
  { id: "dragonpulse", name: "Dragon Pulse", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Dragon Pulse|p2a: Mew"] },
  { id: "drainpunch", name: "Drain Punch", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Drain Punch|p2a: Mew"] },
  { id: "dreameater", name: "Dream Eater", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Dream Eater|p2a: Mew"] },
  { id: "earthpower", name: "Earth Power", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Earth Power|p2a: Mew"] },
  { id: "earthquake", name: "Earthquake", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Earthquake|p2a: Mew"] },
  { id: "electrodrift", name: "Electro Drift", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Electro Drift|p2a: Mew"] },
  { id: "energyball", name: "Energy Ball", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Energy Ball|p2a: Mew"] },
  { id: "expandingforce", name: "Expanding Force", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Expanding Force|p2a: Mew"] },
  { id: "facade", name: "Facade", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Facade|p2a: Mew"] },
  { id: "filletaway", name: "Fillet Away", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Fillet Away|p1a: Mew"] },
  { id: "fireblast", name: "Fire Blast", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Fire Blast|p2a: Mew"] },
  { id: "firstimpression", name: "First Impression", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|First Impression|p2a: Mew"] },
  { id: "flamethrower", name: "Flamethrower", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Flamethrower|p2a: Mew"] },
  { id: "flareblitz", name: "Flare Blitz", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Flare Blitz|p2a: Mew"] },
  { id: "flashcannon", name: "Flash Cannon", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Flash Cannon|p2a: Mew"] },
  { id: "foulplay", name: "Foul Play", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Foul Play|p2a: Mew"] },
  { id: "freezedry", name: "Freeze-Dry", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Freeze-Dry|p2a: Mew"] },
  { id: "futuresight", name: "Future Sight", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Future Sight|p2a: Mew"] },
  { id: "gigadrain", name: "Giga Drain", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Giga Drain|p2a: Mew"] },
  { id: "grassyglide", name: "Grassy Glide", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Grassy Glide|p2a: Mew"] },
  { id: "growth", name: "Growth", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Growth|p1a: Mew"] },
  { id: "gunkshot", name: "Gunk Shot", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Gunk Shot|p2a: Mew"] },
  { id: "headbutt", name: "Headbutt", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Headbutt|p2a: Mew"] },
  { id: "headlongrush", name: "Headlong Rush", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Headlong Rush|p2a: Mew"] },
  { id: "headsmash", name: "Head Smash", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Head Smash|p2a: Mew"] },
  { id: "hex", name: "Hex", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Hex|p2a: Mew"] },
  { id: "highhorsepower", name: "High Horsepower", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|High Horsepower|p2a: Mew"] },
  { id: "honeclaws", name: "Hone Claws", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Hone Claws|p1a: Mew"] },
  { id: "hurricane", name: "Hurricane", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Hurricane|p2a: Mew"] },
  { id: "hydropump", name: "Hydro Pump", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Hydro Pump|p2a: Mew"] },
  { id: "hyperdrill", name: "Hyper Drill", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Hyper Drill|p2a: Mew"] },
  { id: "hypervoice", name: "Hyper Voice", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Hyper Voice|p2a: Mew"] },
  { id: "icebeam", name: "Ice Beam", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Ice Beam|p2a: Mew"] },
  { id: "icepunch", name: "Ice Punch", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Ice Punch|p2a: Mew"] },
  { id: "icespinner", name: "Ice Spinner", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Ice Spinner|p2a: Mew"] },
  { id: "iciclecrash", name: "Icicle Crash", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Icicle Crash|p2a: Mew"] },
  { id: "ironhead", name: "Iron Head", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Iron Head|p2a: Mew"] },
  { id: "irontail", name: "Iron Tail", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Iron Tail|p2a: Mew"] },
  { id: "ivycudgel", name: "Ivy Cudgel", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Ivy Cudgel|p2a: Mew"] },
  { id: "jawlock", name: "Jaw Lock", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Jaw Lock|p2a: Mew"] },
  { id: "kowtowcleave", name: "Kowtow Cleave", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Kowtow Cleave|p2a: Mew"] },
  { id: "lashout", name: "Lash Out", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Lash Out|p2a: Mew"] },
  { id: "lastrespects", name: "Last Respects", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Last Respects|p2a: Mew"] },
  { id: "leafblade", name: "Leaf Blade", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Leaf Blade|p2a: Mew"] },
  { id: "leafstorm", name: "Leaf Storm", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Leaf Storm|p2a: Mew"] },
  { id: "leechlife", name: "Leech Life", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Leech Life|p2a: Mew"] },
  { id: "liquidation", name: "Liquidation", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Liquidation|p2a: Mew"] },
  { id: "lowsweep", name: "Low Sweep", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Low Sweep|p2a: Mew"] },
  { id: "luminacrash", name: "Lumina Crash", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Lumina Crash|p2a: Mew"] },
  { id: "lunge", name: "Lunge", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Lunge|p2a: Mew"] },
  { id: "makeitrain", name: "Make It Rain", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Make It Rain|p2a: Mew"] },
  { id: "mistyexplosion", name: "Misty Explosion", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Misty Explosion|p2a: Mew"] },
  { id: "nastyplot", name: "Nasty Plot", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Nasty Plot|p1a: Mew"] },
  { id: "overheat", name: "Overheat", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Overheat|p2a: Mew"] },
  { id: "petalblizzard", name: "Petal Blizzard", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Petal Blizzard|p2a: Mew"] },
  { id: "playrough", name: "Play Rough", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Play Rough|p2a: Mew"] },
  { id: "poisonjab", name: "Poison Jab", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Poison Jab|p2a: Mew"] },
  { id: "poltergeist", name: "Poltergeist", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Poltergeist||[still]"] },
  { id: "powergem", name: "Power Gem", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Power Gem|p2a: Mew"] },
  { id: "powerwhip", name: "Power Whip", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Power Whip|p2a: Mew"] },
  { id: "psyblade", name: "Psyblade", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Psyblade|p2a: Mew"] },
  { id: "psychic", name: "Psychic", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Psychic|p2a: Mew"] },
  { id: "psychicfangs", name: "Psychic Fangs", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Psychic Fangs|p2a: Mew"] },
  { id: "psyshock", name: "Psyshock", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Psyshock|p2a: Mew"] },
  { id: "rockslide", name: "Rock Slide", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Rock Slide|p2a: Mew"] },
  { id: "seedbomb", name: "Seed Bomb", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Seed Bomb|p2a: Mew"] },
  { id: "shadowball", name: "Shadow Ball", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Shadow Ball|p2a: Mew"] },
  { id: "shadowsneak", name: "Shadow Sneak", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Shadow Sneak|p2a: Mew"] },
  { id: "shiftgear", name: "Shift Gear", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Shift Gear|p1a: Mew"] },
  { id: "sludgebomb", name: "Sludge Bomb", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Sludge Bomb|p2a: Mew"] },
  { id: "sludgewave", name: "Sludge Wave", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Sludge Wave|p2a: Mew"] },
  { id: "smackdown", name: "Smack Down", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Smack Down|p2a: Mew"] },
  { id: "solarblade", name: "Solar Blade", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Solar Blade||[still]"] },
  { id: "spinout", name: "Spin Out", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Spin Out|p2a: Mew"] },
  { id: "spiritbreak", name: "Spirit Break", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Spirit Break|p2a: Mew"] },
  { id: "steelbeam", name: "Steel Beam", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Steel Beam|p2a: Mew"] },
  { id: "steelroller", name: "Steel Roller", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Steel Roller||[still]"] },
  { id: "stoneedge", name: "Stone Edge", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Stone Edge|p2a: Mew"] },
  { id: "strength", name: "Strength", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Strength|p2a: Mew"] },
  { id: "suckerpunch", name: "Sucker Punch", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Sucker Punch||[still]"] },
  { id: "supercellslam", name: "Supercell Slam", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Supercell Slam|p2a: Mew"] },
  { id: "superpower", name: "Superpower", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Superpower|p2a: Mew"] },
  { id: "surf", name: "Surf", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Surf|p2a: Mew"] },
  { id: "swordsdance", name: "Swords Dance", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Swords Dance|p1a: Mew"] },
  { id: "takedown", name: "Take Down", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Take Down|p2a: Mew"] },
  { id: "throatchop", name: "Throat Chop", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Throat Chop|p2a: Mew"] },
  { id: "thunderbolt", name: "Thunderbolt", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Thunderbolt|p2a: Mew"] },
  { id: "thunderclap", name: "Thunderclap", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Thunderclap||[still]"] },
  { id: "torchsong", name: "Torch Song", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Torch Song|p2a: Mew"] },
  { id: "upperhand", name: "Upper Hand", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Upper Hand||[still]"] },
  { id: "uproar", name: "Uproar", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Uproar|p2a: Mew"] },
  { id: "venoshock", name: "Venoshock", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Venoshock|p2a: Mew"] },
  { id: "voltswitch", name: "Volt Switch", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Volt Switch|p2a: Mew"] },
  { id: "waterfall", name: "Waterfall", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Waterfall|p2a: Mew"] },
  { id: "wavecrash", name: "Wave Crash", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Wave Crash|p2a: Mew"] },
  { id: "wildcharge", name: "Wild Charge", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Wild Charge|p2a: Mew"] },
  { id: "woodhammer", name: "Wood Hammer", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Wood Hammer|p2a: Mew"] },
  { id: "xscissor", name: "X-Scissor", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|X-Scissor|p2a: Mew"] },
  { id: "zapcannon", name: "Zap Cannon", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Zap Cannon|p2a: Mew"] },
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
  { id: "armortail", species: "Farigiraf", ability: "Armor Tail", move: "Dream Eater", target: "Mew", actions: 1, expect: ["|move|p1a: Farigiraf|Dream Eater|p2a: Mew"] },
  { id: "beadsofruin", species: "Chi-Yu", ability: "Beads of Ruin", move: "Fire Blast", target: "Mew", actions: 1, expect: ["|-ability|p1a: Chi-Yu|Beads of Ruin","|move|p1a: Chi-Yu|Fire Blast|p2a: Mew"] },
  { id: "blaze", species: "Skeledirge", ability: "Blaze", move: "Torch Song", target: "Mew", actions: 1, expect: ["|move|p1a: Skeledirge|Torch Song|p2a: Mew"] },
  { id: "chlorophyll", species: "Scovillain", ability: "Chlorophyll", move: "Overheat", target: "Mew", actions: 1, expect: ["|move|p1a: Scovillain|Overheat|p2a: Mew"] },
  { id: "commander", species: "Tatsugiri", ability: "Commander", move: "Hydro Pump", target: "Mew", actions: 1, expect: ["|move|p1a: Tatsugiri|Hydro Pump|p2a: Mew"] },
  { id: "defiant", species: "Ogerpon", ability: "Defiant", move: "Wood Hammer", target: "Mew", actions: 1, expect: ["|move|p1a: Ogerpon|Wood Hammer|p2a: Mew"] },
  { id: "eartheater", species: "Orthworm", ability: "Earth Eater", move: "Double-Edge", target: "Mew", actions: 1, expect: ["|move|p1a: Orthworm|Double-Edge|p2a: Mew"] },
  { id: "electromorphosis", species: "Bellibolt", ability: "Electromorphosis", move: "Thunderbolt", target: "Mew", actions: 1, expect: ["|move|p1a: Bellibolt|Thunderbolt|p2a: Mew"] },
  { id: "flashfire", species: "Armarouge", ability: "Flash Fire", move: "Overheat", target: "Mew", actions: 1, expect: ["|move|p1a: Armarouge|Overheat|p2a: Mew"] },
  { id: "goodasgold", species: "Gholdengo", ability: "Good as Gold", move: "Make It Rain", target: "Mew", actions: 1, expect: ["|move|p1a: Gholdengo|Make It Rain|p2a: Mew"] },
  { id: "gooey", species: "Wugtrio", ability: "Gooey", move: "Liquidation", target: "Mew", actions: 1, expect: ["|move|p1a: Wugtrio|Liquidation|p2a: Mew"] },
  { id: "guarddog", species: "Okidogi", ability: "Guard Dog", move: "Superpower", target: "Mew", actions: 1, expect: ["|move|p1a: Okidogi|Superpower|p2a: Mew"] },
  { id: "hadronengine", species: "Miraidon", ability: "Hadron Engine", move: "Electro Drift", target: "Mew", actions: 1, expect: ["|-fieldstart|move: Electric Terrain|[from] ability: Hadron Engine|[of] p1a: Miraidon","|move|p1a: Miraidon|Electro Drift|p2a: Mew"] },
  { id: "hospitality", species: "Sinistcha", ability: "Hospitality", move: "Energy Ball", target: "Mew", actions: 1, expect: ["|move|p1a: Sinistcha|Energy Ball|p2a: Mew"] },
  { id: "insomnia", species: "Spidops", ability: "Insomnia", move: "First Impression", target: "Mew", actions: 1, expect: ["|move|p1a: Spidops|First Impression|p2a: Mew"] },
  { id: "intimidate", species: "Mabosstiff", ability: "Intimidate", move: "Jaw Lock", target: "Mew", actions: 1, expect: ["|-ability|p1a: Mabosstiff|Intimidate|boost","|move|p1a: Mabosstiff|Jaw Lock|p2a: Mew"] },
  { id: "lingeringaroma", species: "Oinkologne", ability: "Lingering Aroma", move: "Double-Edge", target: "Mew", actions: 1, expect: ["|move|p1a: Oinkologne|Double-Edge|p2a: Mew"] },
  { id: "mindseye", species: "Ursaluna-Bloodmoon", ability: "Mind's Eye", move: "Earth Power", target: "Mew", actions: 1, expect: ["|move|p1a: Ursaluna|Earth Power|p2a: Mew"] },
  { id: "moldbreaker", species: "Ogerpon-Hearthflame", ability: "Mold Breaker", move: "Wood Hammer", target: "Mew", actions: 1, expect: ["|-ability|p1a: Ogerpon|Mold Breaker","|move|p1a: Ogerpon|Wood Hammer|p2a: Mew"] },
  { id: "myceliummight", species: "Toedscruel", ability: "Mycelium Might", move: "Earth Power", target: "Mew", actions: 1, expect: ["|move|p1a: Toedscruel|Earth Power|p2a: Mew"] },
  { id: "opportunist", species: "Espathra", ability: "Opportunist", move: "Expanding Force", target: "Mew", actions: 1, expect: ["|move|p1a: Espathra|Expanding Force|p2a: Mew"] },
  { id: "orichalcumpulse", species: "Koraidon", ability: "Orichalcum Pulse", move: "Collision Course", target: "Mew", actions: 1, expect: ["|-weather|SunnyDay|[from] ability: Orichalcum Pulse|[of] p1a: Koraidon","|move|p1a: Koraidon|Collision Course|p2a: Mew"] },
  { id: "overcoat", species: "Revavroom", ability: "Overcoat", move: "Spin Out", target: "Mew", actions: 1, expect: ["|move|p1a: Revavroom|Spin Out|p2a: Mew"] },
  { id: "poisonpoint", species: "Clodsire", ability: "Poison Point", move: "Gunk Shot", target: "Mew", actions: 1, expect: ["|move|p1a: Clodsire|Gunk Shot|p2a: Mew"] },
  { id: "poisonpuppeteer", species: "Pecharunt", ability: "Poison Puppeteer", move: "Sludge Wave", target: "Mew", actions: 1, expect: ["|move|p1a: Pecharunt|Sludge Wave|p2a: Mew"] },
  { id: "protean", species: "Meowscarada", ability: "Protean", move: "Petal Blizzard", target: "Mew", actions: 1, expect: ["|move|p1a: Meowscarada|Petal Blizzard|p2a: Mew","|-start|p1a: Meowscarada|typechange|Grass|[from] ability: Protean"] },
  { id: "protosynthesis", species: "Brute Bonnet", ability: "Protosynthesis", move: "Sucker Punch", target: "Mew", actions: 1, expect: ["|move|p1a: Brute Bonnet|Sucker Punch||[still]"] },
  { id: "purifyingsalt", species: "Garganacl", ability: "Purifying Salt", move: "Stone Edge", target: "Mew", actions: 1, expect: ["|move|p1a: Garganacl|Stone Edge|p2a: Mew"] },
  { id: "quarkdrive", species: "Iron Boulder", ability: "Quark Drive", move: "Solar Blade", target: "Mew", actions: 1, expect: ["|move|p1a: Iron Boulder|Solar Blade||[still]"] },
  { id: "regenerator", species: "Cyclizar", ability: "Regenerator", move: "Body Slam", target: "Mew", actions: 1, expect: ["|move|p1a: Cyclizar|Body Slam|p2a: Mew"] },
  { id: "rockypayload", species: "Bombirdier", ability: "Rocky Payload", move: "Foul Play", target: "Mew", actions: 1, expect: ["|move|p1a: Bombirdier|Foul Play|p2a: Mew"] },
  { id: "sandrush", species: "Houndstone", ability: "Sand Rush", move: "Poltergeist", target: "Mew", actions: 1, expect: ["|move|p1a: Houndstone|Poltergeist||[still]"] },
  { id: "scrappy", species: "Flamigo", ability: "Scrappy", move: "Brave Bird", target: "Mew", actions: 1, expect: ["|move|p1a: Flamigo|Brave Bird|p2a: Mew"] },
  { id: "seedsower", species: "Arboliva", ability: "Seed Sower", move: "Energy Ball", target: "Mew", actions: 1, expect: ["|move|p1a: Arboliva|Energy Ball|p2a: Mew"] },
  { id: "serenegrace", species: "Dudunsparce", ability: "Serene Grace", move: "Hyper Drill", target: "Mew", actions: 1, expect: ["|move|p1a: Dudunsparce|Hyper Drill|p2a: Mew"] },
  { id: "sharpness", species: "Veluza", ability: "Sharpness", move: "Psychic Fangs", target: "Mew", actions: 1, expect: ["|move|p1a: Veluza|Psychic Fangs|p2a: Mew"] },
  { id: "sheerforce", species: "Cetitan", ability: "Sheer Force", move: "Ice Spinner", target: "Mew", actions: 1, expect: ["|move|p1a: Cetitan|Ice Spinner|p2a: Mew"] },
  { id: "stamina", species: "Archaludon", ability: "Stamina", move: "Steel Beam", target: "Mew", actions: 1, expect: ["|move|p1a: Archaludon|Steel Beam|p2a: Mew"] },
  { id: "sturdy", species: "Ogerpon-Cornerstone", ability: "Sturdy", move: "Wood Hammer", target: "Mew", actions: 1, expect: ["|move|p1a: Ogerpon|Wood Hammer|p2a: Mew"] },
  { id: "supremeoverlord", species: "Kingambit", ability: "Supreme Overlord", move: "Kowtow Cleave", target: "Mew", actions: 1, expect: ["|move|p1a: Kingambit|Kowtow Cleave|p2a: Mew"] },
  { id: "swarm", species: "Lokix", ability: "Swarm", move: "Sucker Punch", target: "Mew", actions: 1, expect: ["|move|p1a: Lokix|Sucker Punch||[still]"] },
  { id: "swordofruin", species: "Chien-Pao", ability: "Sword of Ruin", move: "Crunch", target: "Mew", actions: 1, expect: ["|-ability|p1a: Chien-Pao|Sword of Ruin","|move|p1a: Chien-Pao|Crunch|p2a: Mew"] },
  { id: "synchronize", species: "Rabsca", ability: "Synchronize", move: "Bug Buzz", target: "Mew", actions: 1, expect: ["|move|p1a: Rabsca|Bug Buzz|p2a: Mew"] },
  { id: "tabletsofruin", species: "Wo-Chien", ability: "Tablets of Ruin", move: "Energy Ball", target: "Mew", actions: 1, expect: ["|-ability|p1a: Wo-Chien|Tablets of Ruin","|move|p1a: Wo-Chien|Energy Ball|p2a: Mew"] },
  { id: "technician", species: "Maushold", ability: "Technician", move: "Double-Edge", target: "Mew", actions: 1, expect: ["|move|p1a: Maushold|Double-Edge|p2a: Mew"] },
  { id: "terashift", species: "Terapagos", ability: "Tera Shift", move: "Bug Buzz", target: "Mew", actions: 1, expect: ["|move|p1a: Terapagos|Bug Buzz|p2a: Mew"] },
  { id: "thermalexchange", species: "Baxcalibur", ability: "Thermal Exchange", move: "Dragon Claw", target: "Mew", actions: 1, expect: ["|move|p1a: Baxcalibur|Dragon Claw|p2a: Mew"] },
  { id: "torrent", species: "Quaquaval", ability: "Torrent", move: "Wave Crash", target: "Mew", actions: 1, expect: ["|move|p1a: Quaquaval|Wave Crash|p2a: Mew"] },
  { id: "toxicchain", species: "Fezandipiti", ability: "Toxic Chain", move: "Poison Jab", target: "Mew", actions: 1, expect: ["|move|p1a: Fezandipiti|Poison Jab|p2a: Mew"] },
  { id: "toxicdebris", species: "Glimmora", ability: "Toxic Debris", move: "Sludge Wave", target: "Mew", actions: 1, expect: ["|move|p1a: Glimmora|Sludge Wave|p2a: Mew"] },
  { id: "unaware", species: "Dondozo", ability: "Unaware", move: "Wave Crash", target: "Mew", actions: 1, expect: ["|move|p1a: Dondozo|Wave Crash|p2a: Mew"] },
  { id: "unburden", species: "Grafaiai", ability: "Unburden", move: "Gunk Shot", target: "Mew", actions: 1, expect: ["|move|p1a: Grafaiai|Gunk Shot|p2a: Mew"] },
  { id: "vesselofruin", species: "Ting-Lu", ability: "Vessel of Ruin", move: "Earthquake", target: "Mew", actions: 1, expect: ["|-ability|p1a: Ting-Lu|Vessel of Ruin","|move|p1a: Ting-Lu|Earthquake|p2a: Mew"] },
  { id: "vitalspirit", species: "Annihilape", ability: "Vital Spirit", move: "Cross Chop", target: "Mew", actions: 1, expect: ["|move|p1a: Annihilape|Cross Chop|p2a: Mew"] },
  { id: "voltabsorb", species: "Pawmot", ability: "Volt Absorb", move: "Double Shock", target: "Mew", actions: 1, expect: ["|move|p1a: Pawmot|Double Shock|p2a: Mew"] },
  { id: "waterabsorb", species: "Ogerpon-Wellspring", ability: "Water Absorb", move: "Wood Hammer", target: "Mew", actions: 1, expect: ["|move|p1a: Ogerpon|Wood Hammer|p2a: Mew"] },
  { id: "wellbakedbody", species: "Dachsbun", ability: "Well-Baked Body", move: "Double-Edge", target: "Mew", actions: 1, expect: ["|move|p1a: Dachsbun|Double-Edge|p2a: Mew"] },
  { id: "windpower", species: "Kilowattrel", ability: "Wind Power", move: "Thunderbolt", target: "Mew", actions: 1, expect: ["|move|p1a: Kilowattrel|Thunderbolt|p2a: Mew"] },
  { id: "windrider", species: "Brambleghast", ability: "Wind Rider", move: "Power Whip", target: "Mew", actions: 1, expect: ["|move|p1a: Brambleghast|Power Whip|p2a: Mew"] },
  { id: "zerotohero", species: "Palafin", ability: "Zero to Hero", move: "Liquidation", target: "Mew", actions: 1, expect: ["|move|p1a: Palafin|Liquidation|p2a: Mew"] },
];

export function createGen9PaldeaMechanics(): MechanicsDefinition[] {
  const moves = MOVES.map((row) =>
    gen9({
      id: `gen9-paldea-move-${row.id}`,
      covers: [`gen9/move:${row.id}`],
      note: `${row.name} executes under Gen 9 rules.`,
      sides: { p1: [mon(row.user, [row.name])], p2: [mon(row.target, ['Splash'])] },
      actions: Array.from({ length: row.actions }, () => m(0)),
      expect: row.expect.map((line) => P(line)),
    }),
  );
  const abilities = ABILITIES.map((row) =>
    gen9({
      id: `gen9-paldea-ability-${row.id}`,
      covers: [`gen9/ability:${row.id}`],
      note: `${row.ability} is on the field when ${row.species} moves, under Gen 9 rules.`,
      sides: {
        p1: [mon(row.species, [row.move], { ability: row.ability })],
        p2: [mon(row.target, ['Splash'])],
      },
      actions: Array.from({ length: row.actions }, () => m(0)),
      expect: row.expect.map((line) => P(line)),
    }),
  );
  const items: MechanicsDefinition[] = [
    gen9({
      id: 'gen9-paldea-item-lifeorb',
      covers: ['gen9/item:lifeorb'],
      note: 'Life Orb boosts the hit and chips the holder.',
      sides: {
        p1: [mon('Mew', ['Tackle'], { item: 'Life Orb' })],
        p2: [mon('Blissey', ['Splash'])],
      },
      actions: [m(0)],
      expect: [P('|move|p1a: Mew|Tackle|p2a: Blissey'), P('|-damage|p1a: Mew|')],
    }),
    gen9({
      id: 'gen9-paldea-item-choiceband',
      covers: ['gen9/item:choiceband'],
      note: 'Choice Band multiplies Attack by 1.5.',
      sides: {
        p1: [mon('Mew', ['Tackle'], { item: 'Choice Band' })],
        p2: [mon('Blissey', ['Splash'])],
      },
      variant: { p1: [mon('Mew', ['Tackle'])], p2: [mon('Blissey', ['Splash'])] },
      actions: [m(0)],
      expect: [P('|move|p1a: Mew|Tackle|p2a: Blissey'), P('|-damage|p2a: Blissey|')],
      absent: [/^\|-crit\|/],
      check: (main, variant) => {
        const scored = ratio(hits(main, 'p2a: Blissey')[0]!, hits(variant!, 'p2a: Blissey')[0]!);
        return scored >= 1.4 ? null : `Choice Band ratio ${scored}`;
      },
    }),
    gen9({
      id: 'gen9-paldea-item-choicespecs',
      covers: ['gen9/item:choicespecs'],
      note: 'Choice Specs multiplies Sp. Atk by 1.5.',
      sides: {
        p1: [mon('Mew', ['Swift'], { item: 'Choice Specs' })],
        p2: [mon('Blissey', ['Splash'])],
      },
      variant: { p1: [mon('Mew', ['Swift'])], p2: [mon('Blissey', ['Splash'])] },
      actions: [m(0)],
      expect: [P('|move|p1a: Mew|Swift|p2a: Blissey'), P('|-damage|p2a: Blissey|')],
      absent: [/^\|-crit\|/],
      check: (main, variant) => {
        const scored = ratio(hits(main, 'p2a: Blissey')[0]!, hits(variant!, 'p2a: Blissey')[0]!);
        return scored >= 1.4 ? null : `Choice Specs ratio ${scored}`;
      },
    }),
    gen9({
      id: 'gen9-paldea-item-choicescarf',
      covers: ['gen9/item:choicescarf'],
      note: 'Choice Scarf multiplies Speed by 1.5, so Mew moves before Jolteon.',
      sides: {
        p1: [mon('Mew', ['Tackle'], { item: 'Choice Scarf' })],
        p2: [mon('Jolteon', ['Tackle'])],
      },
      variant: { p1: [mon('Mew', ['Tackle'])], p2: [mon('Jolteon', ['Tackle'])] },
      actions: [m(0)],
      expect: [P('|move|p1a: Mew|Tackle|')],
      check: (main, variant) => {
        if (moveOrder(main, 1)[0] !== 'p1a: Mew') return 'Choice Scarf should move first';
        if (moveOrder(variant!, 1)[0] !== 'p2a: Jolteon') return 'Mew without Scarf should move second';
        return null;
      },
    }),
    gen9({
      id: 'gen9-paldea-item-blacksludge',
      covers: ['gen9/item:blacksludge'],
      note: 'Black Sludge heals a Poison holder at the end of the turn.',
      sides: {
        p1: [mon('Clodsire', ['Splash'], { ability: 'Poison Point', item: 'Black Sludge' })],
        p2: [mon('Mew', ['Seismic Toss'])],
      },
      actions: [m(0)],
      expect: [P('|-heal|p1a: Clodsire|')],
    }),
    gen9({
      id: 'gen9-paldea-item-wellspringmask',
      covers: ['gen9/item:wellspringmask'],
      note: 'Wellspring Mask is held while Ogerpon attacks.',
      sides: {
        p1: [mon('Ogerpon-Wellspring', ['Ivy Cudgel'], { item: 'Wellspring Mask' })],
        p2: [mon('Mew', ['Splash'])],
      },
      actions: [m(0)],
      expect: [P('|move|p1a: Ogerpon|Ivy Cudgel|p2a: Mew')],
    }),
    gen9({
      id: 'gen9-paldea-item-hearthflamemask',
      covers: ['gen9/item:hearthflamemask'],
      note: 'Hearthflame Mask is held while Ogerpon attacks.',
      sides: {
        p1: [mon('Ogerpon-Hearthflame', ['Ivy Cudgel'], { item: 'Hearthflame Mask' })],
        p2: [mon('Mew', ['Splash'])],
      },
      actions: [m(0)],
      expect: [P('|move|p1a: Ogerpon|Ivy Cudgel|p2a: Mew')],
    }),
    gen9({
      id: 'gen9-paldea-item-cornerstonemask',
      covers: ['gen9/item:cornerstonemask'],
      note: 'Cornerstone Mask is held while Ogerpon attacks.',
      sides: {
        p1: [mon('Ogerpon-Cornerstone', ['Ivy Cudgel'], { item: 'Cornerstone Mask' })],
        p2: [mon('Mew', ['Splash'])],
      },
      actions: [m(0)],
      expect: [P('|move|p1a: Ogerpon|Ivy Cudgel|p2a: Mew')],
    })
  ];
  return [...moves, ...abilities, ...items];
}
