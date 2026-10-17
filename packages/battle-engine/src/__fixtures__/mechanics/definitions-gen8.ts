/**
 * Gen 8 mechanics fixtures (test-only). Every ability, item and move the
 * Galar pool uses, on the simulator gen8 ruleset. Seeds are pinned in
 * goldens.json by `npm run summit:mechanics -- --update --only=gen8-`.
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

const gen8 = (definition: Omit<MechanicsDefinition, 'ruleset'>): MechanicsDefinition => ({
  ruleset: 'gen8',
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
  { id: "appleacid", name: "Apple Acid", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Apple Acid|p2a: Mew"] },
  { id: "assurance", name: "Assurance", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Assurance|p2a: Mew"] },
  { id: "aurawheel", name: "Aura Wheel", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Aura Wheel||[still]"] },
  { id: "aurorabeam", name: "Aurora Beam", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Aurora Beam|p2a: Mew"] },
  { id: "blizzard", name: "Blizzard", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Blizzard|p2a: Mew"] },
  { id: "bodypress", name: "Body Press", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Body Press|p2a: Mew"] },
  { id: "bodyslam", name: "Body Slam", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Body Slam|p2a: Mew"] },
  { id: "boltbeak", name: "Bolt Beak", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Bolt Beak|p2a: Mew"] },
  { id: "boomburst", name: "Boomburst", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Boomburst|p2a: Mew"] },
  { id: "bravebird", name: "Brave Bird", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Brave Bird|p2a: Mew"] },
  { id: "breakingswipe", name: "Breaking Swipe", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Breaking Swipe|p2a: Mew"] },
  { id: "brickbreak", name: "Brick Break", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Brick Break|p2a: Mew"] },
  { id: "bugbuzz", name: "Bug Buzz", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Bug Buzz|p2a: Mew"] },
  { id: "bulkup", name: "Bulk Up", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Bulk Up|p1a: Mew"] },
  { id: "bulldoze", name: "Bulldoze", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Bulldoze|p2a: Mew"] },
  { id: "burnup", name: "Burn Up", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Burn Up||[still]"] },
  { id: "calmmind", name: "Calm Mind", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Calm Mind|p1a: Mew"] },
  { id: "closecombat", name: "Close Combat", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Close Combat|p2a: Mew"] },
  { id: "coil", name: "Coil", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Coil|p1a: Mew"] },
  { id: "covet", name: "Covet", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Covet|p2a: Mew"] },
  { id: "crunch", name: "Crunch", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Crunch|p2a: Mew"] },
  { id: "darkestlariat", name: "Darkest Lariat", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Darkest Lariat|p2a: Mew"] },
  { id: "darkpulse", name: "Dark Pulse", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Dark Pulse|p2a: Mew"] },
  { id: "dazzlinggleam", name: "Dazzling Gleam", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Dazzling Gleam|p2a: Mew"] },
  { id: "discharge", name: "Discharge", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Discharge|p2a: Mew"] },
  { id: "doubleedge", name: "Double-Edge", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Double-Edge|p2a: Mew"] },
  { id: "dracometeor", name: "Draco Meteor", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Draco Meteor|p2a: Mew"] },
  { id: "dragonbreath", name: "Dragon Breath", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Dragon Breath|p2a: Mew"] },
  { id: "dragonclaw", name: "Dragon Claw", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Dragon Claw|p2a: Mew"] },
  { id: "dragondance", name: "Dragon Dance", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Dragon Dance|p1a: Mew"] },
  { id: "dragonenergy", name: "Dragon Energy", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Dragon Energy|p2a: Mew"] },
  { id: "dragonpulse", name: "Dragon Pulse", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Dragon Pulse|p2a: Mew"] },
  { id: "dragonrush", name: "Dragon Rush", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Dragon Rush|p2a: Mew"] },
  { id: "drainingkiss", name: "Draining Kiss", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Draining Kiss|p2a: Mew"] },
  { id: "drainpunch", name: "Drain Punch", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Drain Punch|p2a: Mew"] },
  { id: "dreameater", name: "Dream Eater", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Dream Eater|p2a: Mew"] },
  { id: "drillpeck", name: "Drill Peck", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Drill Peck|p2a: Mew"] },
  { id: "drillrun", name: "Drill Run", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Drill Run|p2a: Mew"] },
  { id: "drumbeating", name: "Drum Beating", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Drum Beating|p2a: Mew"] },
  { id: "dynamaxcannon", name: "Dynamax Cannon", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Dynamax Cannon|p2a: Mew"] },
  { id: "earthpower", name: "Earth Power", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Earth Power|p2a: Mew"] },
  { id: "earthquake", name: "Earthquake", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Earthquake|p2a: Mew"] },
  { id: "energyball", name: "Energy Ball", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Energy Ball|p2a: Mew"] },
  { id: "expandingforce", name: "Expanding Force", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Expanding Force|p2a: Mew"] },
  { id: "facade", name: "Facade", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Facade|p2a: Mew"] },
  { id: "fireblast", name: "Fire Blast", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Fire Blast|p2a: Mew"] },
  { id: "firelash", name: "Fire Lash", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Fire Lash|p2a: Mew"] },
  { id: "firepunch", name: "Fire Punch", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Fire Punch|p2a: Mew"] },
  { id: "fishiousrend", name: "Fishious Rend", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Fishious Rend|p2a: Mew"] },
  { id: "flamethrower", name: "Flamethrower", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Flamethrower|p2a: Mew"] },
  { id: "flareblitz", name: "Flare Blitz", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Flare Blitz|p2a: Mew"] },
  { id: "flashcannon", name: "Flash Cannon", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Flash Cannon|p2a: Mew"] },
  { id: "foulplay", name: "Foul Play", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Foul Play|p2a: Mew"] },
  { id: "freezingglare", name: "Freezing Glare", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Freezing Glare|p2a: Mew"] },
  { id: "gigadrain", name: "Giga Drain", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Giga Drain|p2a: Mew"] },
  { id: "grassyglide", name: "Grassy Glide", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Grassy Glide|p2a: Mew"] },
  { id: "growth", name: "Growth", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Growth|p1a: Mew"] },
  { id: "gunkshot", name: "Gunk Shot", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Gunk Shot|p2a: Mew"] },
  { id: "headbutt", name: "Headbutt", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Headbutt|p2a: Mew"] },
  { id: "headsmash", name: "Head Smash", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Head Smash|p2a: Mew"] },
  { id: "hex", name: "Hex", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Hex|p2a: Mew"] },
  { id: "highhorsepower", name: "High Horsepower", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|High Horsepower|p2a: Mew"] },
  { id: "hurricane", name: "Hurricane", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Hurricane|p2a: Mew"] },
  { id: "hydropump", name: "Hydro Pump", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Hydro Pump|p2a: Mew"] },
  { id: "hypervoice", name: "Hyper Voice", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Hyper Voice|p2a: Mew"] },
  { id: "icebeam", name: "Ice Beam", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Ice Beam|p2a: Mew"] },
  { id: "icepunch", name: "Ice Punch", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Ice Punch|p2a: Mew"] },
  { id: "iciclecrash", name: "Icicle Crash", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Icicle Crash|p2a: Mew"] },
  { id: "ironhead", name: "Iron Head", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Iron Head|p2a: Mew"] },
  { id: "leafstorm", name: "Leaf Storm", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Leaf Storm|p2a: Mew"] },
  { id: "leechlife", name: "Leech Life", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Leech Life|p2a: Mew"] },
  { id: "liquidation", name: "Liquidation", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Liquidation|p2a: Mew"] },
  { id: "lunge", name: "Lunge", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Lunge|p2a: Mew"] },
  { id: "magicalleaf", name: "Magical Leaf", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Magical Leaf|p2a: Mew"] },
  { id: "megahorn", name: "Megahorn", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Megahorn|p2a: Mew"] },
  { id: "megakick", name: "Mega Kick", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Mega Kick|p2a: Mew"] },
  { id: "mistyexplosion", name: "Misty Explosion", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Misty Explosion|p2a: Mew"] },
  { id: "nastyplot", name: "Nasty Plot", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Nasty Plot|p1a: Mew"] },
  { id: "overheat", name: "Overheat", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Overheat|p2a: Mew"] },
  { id: "playrough", name: "Play Rough", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Play Rough|p2a: Mew"] },
  { id: "pluck", name: "Pluck", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Pluck|p2a: Mew"] },
  { id: "poltergeist", name: "Poltergeist", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Poltergeist||[still]"] },
  { id: "powerwhip", name: "Power Whip", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Power Whip|p2a: Mew"] },
  { id: "psychic", name: "Psychic", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Psychic|p2a: Mew"] },
  { id: "psychicfangs", name: "Psychic Fangs", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Psychic Fangs|p2a: Mew"] },
  { id: "psychocut", name: "Psycho Cut", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Psycho Cut|p2a: Mew"] },
  { id: "pyroball", name: "Pyro Ball", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Pyro Ball|p2a: Mew"] },
  { id: "quiverdance", name: "Quiver Dance", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Quiver Dance|p1a: Mew"] },
  { id: "revenge", name: "Revenge", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Revenge|p2a: Mew"] },
  { id: "risingvoltage", name: "Rising Voltage", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Rising Voltage|p2a: Mew"] },
  { id: "rockslide", name: "Rock Slide", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Rock Slide|p2a: Mew"] },
  { id: "sacredsword", name: "Sacred Sword", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Sacred Sword|p2a: Mew"] },
  { id: "scald", name: "Scald", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Scald|p2a: Mew"] },
  { id: "seedbomb", name: "Seed Bomb", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Seed Bomb|p2a: Mew"] },
  { id: "shadowball", name: "Shadow Ball", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Shadow Ball|p2a: Mew"] },
  { id: "shadowclaw", name: "Shadow Claw", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Shadow Claw|p2a: Mew"] },
  { id: "shellsidearm", name: "Shell Side Arm", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Shell Side Arm|p2a: Mew|[anim] Shell Side Arm Physical"] },
  { id: "sludgebomb", name: "Sludge Bomb", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Sludge Bomb|p2a: Mew"] },
  { id: "sludgewave", name: "Sludge Wave", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Sludge Wave|p2a: Mew"] },
  { id: "snarl", name: "Snarl", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Snarl|p2a: Mew"] },
  { id: "snipeshot", name: "Snipe Shot", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Snipe Shot|p2a: Mew"] },
  { id: "solarblade", name: "Solar Blade", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Solar Blade||[still]"] },
  { id: "spark", name: "Spark", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Spark|p2a: Mew"] },
  { id: "steelbeam", name: "Steel Beam", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Steel Beam|p2a: Mew"] },
  { id: "steelroller", name: "Steel Roller", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Steel Roller||[still]"] },
  { id: "stompingtantrum", name: "Stomping Tantrum", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Stomping Tantrum|p2a: Mew"] },
  { id: "stoneedge", name: "Stone Edge", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Stone Edge|p2a: Mew"] },
  { id: "suckerpunch", name: "Sucker Punch", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Sucker Punch||[still]"] },
  { id: "superpower", name: "Superpower", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Superpower|p2a: Mew"] },
  { id: "surf", name: "Surf", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Surf|p2a: Mew"] },
  { id: "swordsdance", name: "Swords Dance", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Swords Dance|p1a: Mew"] },
  { id: "throatchop", name: "Throat Chop", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Throat Chop|p2a: Mew"] },
  { id: "thunderbolt", name: "Thunderbolt", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Thunderbolt|p2a: Mew"] },
  { id: "thunderouskick", name: "Thunderous Kick", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Thunderous Kick|p2a: Mew"] },
  { id: "thunderpunch", name: "Thunder Punch", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Thunder Punch|p2a: Mew"] },
  { id: "uproar", name: "Uproar", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Uproar|p2a: Mew"] },
  { id: "voltswitch", name: "Volt Switch", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Volt Switch|p2a: Mew"] },
  { id: "waterfall", name: "Waterfall", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Waterfall|p2a: Mew"] },
  { id: "wildcharge", name: "Wild Charge", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Wild Charge|p2a: Mew"] },
  { id: "woodhammer", name: "Wood Hammer", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Wood Hammer|p2a: Mew"] },
  { id: "zapcannon", name: "Zap Cannon", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Zap Cannon|p2a: Mew"] },
  { id: "zingzap", name: "Zing Zap", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Zing Zap|p2a: Mew"] },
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
  { id: "battlearmor", species: "Falinks", ability: "Battle Armor", move: "Superpower", target: "Mew", actions: 1, expect: ["|move|p1a: Falinks|Superpower|p2a: Mew"] },
  { id: "berserk", species: "Moltres-Galar", ability: "Berserk", move: "Dark Pulse", target: "Mew", actions: 1, expect: ["|move|p1a: Moltres|Dark Pulse|p2a: Mew"] },
  { id: "bulletproof", species: "Dubwool", ability: "Bulletproof", move: "Body Slam", target: "Mew", actions: 1, expect: ["|move|p1a: Dubwool|Body Slam|p2a: Mew"] },
  { id: "cheekpouch", species: "Greedent", ability: "Cheek Pouch", move: "Superpower", target: "Mew", actions: 1, expect: ["|move|p1a: Greedent|Superpower|p2a: Mew"] },
  { id: "chillingneigh", species: "Glastrier", ability: "Chilling Neigh", move: "Superpower", target: "Mew", actions: 1, expect: ["|move|p1a: Glastrier|Superpower|p2a: Mew"] },
  { id: "competitive", species: "Articuno-Galar", ability: "Competitive", move: "Dream Eater", target: "Mew", actions: 1, expect: ["|move|p1a: Articuno|Dream Eater|p2a: Mew"] },
  { id: "dauntlessshield", species: "Zamazenta", ability: "Dauntless Shield", move: "Close Combat", target: "Mew", actions: 1, expect: ["|-ability|p1a: Zamazenta|Dauntless Shield|boost","|move|p1a: Zamazenta|Close Combat|p2a: Mew"] },
  { id: "defiant", species: "Zapdos-Galar", ability: "Defiant", move: "Superpower", target: "Mew", actions: 1, expect: ["|move|p1a: Zapdos|Superpower|p2a: Mew"] },
  { id: "dragonsmaw", species: "Regidrago", ability: "Dragon's Maw", move: "Dragon Energy", target: "Mew", actions: 1, expect: ["|move|p1a: Regidrago|Dragon Energy|p2a: Mew"] },
  { id: "flashfire", species: "Centiskorch", ability: "Flash Fire", move: "Fire Lash", target: "Mew", actions: 1, expect: ["|move|p1a: Centiskorch|Fire Lash|p2a: Mew"] },
  { id: "gorillatactics", species: "Darmanitan-Galar", ability: "Gorilla Tactics", move: "Flare Blitz", target: "Mew", actions: 1, expect: ["|move|p1a: Darmanitan|Flare Blitz|p2a: Mew"] },
  { id: "grimneigh", species: "Spectrier", ability: "Grim Neigh", move: "Hex", target: "Mew", actions: 1, expect: ["|move|p1a: Spectrier|Hex|p2a: Mew"] },
  { id: "gulpmissile", species: "Cramorant", ability: "Gulp Missile", move: "Hydro Pump", target: "Mew", actions: 1, expect: ["|move|p1a: Cramorant|Hydro Pump|p2a: Mew"] },
  { id: "hungerswitch", species: "Morpeko", ability: "Hunger Switch", move: "Aura Wheel", target: "Mew", actions: 1, expect: ["|move|p1a: Morpeko|Aura Wheel|p2a: Mew"] },
  { id: "iceface", species: "Eiscue", ability: "Ice Face", move: "Head Smash", target: "Mew", actions: 1, expect: ["|move|p1a: Eiscue|Head Smash|p2a: Mew"] },
  { id: "infiltrator", species: "Dragapult", ability: "Infiltrator", move: "Double-Edge", target: "Mew", actions: 1, expect: ["|move|p1a: Dragapult|Double-Edge|p2a: Mew"] },
  { id: "innerfocus", species: "Indeedee", ability: "Inner Focus", move: "Hyper Voice", target: "Mew", actions: 1, expect: ["|move|p1a: Indeedee|Hyper Voice|p2a: Mew"] },
  { id: "intrepidsword", species: "Zacian", ability: "Intrepid Sword", move: "Close Combat", target: "Mew", actions: 1, expect: ["|-ability|p1a: Zacian|Intrepid Sword|boost","|move|p1a: Zacian|Close Combat|p2a: Mew"] },
  { id: "leafguard", species: "Zarude", ability: "Leaf Guard", move: "Power Whip", target: "Mew", actions: 1, expect: ["|move|p1a: Zarude|Power Whip|p2a: Mew"] },
  { id: "libero", species: "Cinderace", ability: "Libero", move: "Pyro Ball", target: "Mew", actions: 1, expect: ["|move|p1a: Cinderace|Pyro Ball|p2a: Mew"] },
  { id: "lightmetal", species: "Duraludon", ability: "Light Metal", move: "Steel Beam", target: "Mew", actions: 1, expect: ["|move|p1a: Duraludon|Steel Beam|p2a: Mew"] },
  { id: "lightningrod", species: "Pincurchin", ability: "Lightning Rod", move: "Zing Zap", target: "Mew", actions: 1, expect: ["|move|p1a: Pincurchin|Zing Zap|p2a: Mew"] },
  { id: "magicbounce", species: "Hatterene", ability: "Magic Bounce", move: "Misty Explosion", target: "Mew", actions: 1, expect: ["|move|p1a: Hatterene|Misty Explosion|p2a: Mew"] },
  { id: "mimicry", species: "Stunfisk-Galar", ability: "Mimicry", move: "Earthquake", target: "Mew", actions: 1, expect: ["|move|p1a: Stunfisk|Earthquake|p2a: Mew"] },
  { id: "neutralizinggas", species: "Weezing-Galar", ability: "Neutralizing Gas", move: "Play Rough", target: "Mew", actions: 1, expect: ["|-ability|p1a: Weezing|Neutralizing Gas","|move|p1a: Weezing|Play Rough|p2a: Mew"] },
  { id: "overgrow", species: "Rillaboom", ability: "Overgrow", move: "Wood Hammer", target: "Mew", actions: 1, expect: ["|move|p1a: Rillaboom|Wood Hammer|p2a: Mew"] },
  { id: "powerspot", species: "Stonjourner", ability: "Power Spot", move: "Stone Edge", target: "Mew", actions: 1, expect: ["|move|p1a: Stonjourner|Stone Edge|p2a: Mew"] },
  { id: "prankster", species: "Grimmsnarl", ability: "Prankster", move: "Darkest Lariat", target: "Mew", actions: 1, expect: ["|move|p1a: Grimmsnarl|Darkest Lariat|p2a: Mew"] },
  { id: "pressure", species: "Corviknight", ability: "Pressure", move: "Drill Peck", target: "Mew", actions: 1, expect: ["|-ability|p1a: Corviknight|Pressure","|move|p1a: Corviknight|Drill Peck|p2a: Mew"] },
  { id: "punkrock", species: "Toxtricity", ability: "Punk Rock", move: "Boomburst", target: "Mew", actions: 1, expect: ["|move|p1a: Toxtricity|Boomburst|p2a: Mew"] },
  { id: "reckless", species: "Obstagoon", ability: "Reckless", move: "Body Slam", target: "Mew", actions: 1, expect: ["|move|p1a: Obstagoon|Body Slam|p2a: Mew"] },
  { id: "regenerator", species: "Eldegoss", ability: "Regenerator", move: "Energy Ball", target: "Mew", actions: 1, expect: ["|move|p1a: Eldegoss|Energy Ball|p2a: Mew"] },
  { id: "ripen", species: "Appletun", ability: "Ripen", move: "Energy Ball", target: "Mew", actions: 1, expect: ["|move|p1a: Appletun|Energy Ball|p2a: Mew"] },
  { id: "runaway", species: "Rapidash-Galar", ability: "Run Away", move: "Double-Edge", target: "Mew", actions: 1, expect: ["|move|p1a: Rapidash|Double-Edge|p2a: Mew"] },
  { id: "sandspit", species: "Sandaconda", ability: "Sand Spit", move: "High Horsepower", target: "Mew", actions: 1, expect: ["|move|p1a: Sandaconda|High Horsepower|p2a: Mew"] },
  { id: "sheerforce", species: "Copperajah", ability: "Sheer Force", move: "Steel Roller", target: "Mew", actions: 1, expect: ["|move|p1a: Copperajah|Steel Roller||[still]"] },
  { id: "shielddust", species: "Frosmoth", ability: "Shield Dust", move: "Ice Beam", target: "Mew", actions: 1, expect: ["|move|p1a: Frosmoth|Ice Beam|p2a: Mew"] },
  { id: "steadfast", species: "Sirfetch’d", ability: "Steadfast", move: "Superpower", target: "Mew", actions: 1, expect: ["|move|p1a: Sirfetch’d|Superpower|p2a: Mew"] },
  { id: "strongjaw", species: "Boltund", ability: "Strong Jaw", move: "Thunderbolt", target: "Mew", actions: 1, expect: ["|move|p1a: Boltund|Thunderbolt|p2a: Mew"] },
  { id: "swarm", species: "Orbeetle", ability: "Swarm", move: "Bug Buzz", target: "Mew", actions: 1, expect: ["|move|p1a: Orbeetle|Bug Buzz|p2a: Mew"] },
  { id: "sweetveil", species: "Alcremie", ability: "Sweet Veil", move: "Dazzling Gleam", target: "Mew", actions: 1, expect: ["|move|p1a: Alcremie|Dazzling Gleam|p2a: Mew"] },
  { id: "swiftswim", species: "Barraskewda", ability: "Swift Swim", move: "Liquidation", target: "Mew", actions: 1, expect: ["|move|p1a: Barraskewda|Liquidation|p2a: Mew"] },
  { id: "tangledfeet", species: "Mr. Rime", ability: "Tangled Feet", move: "Dream Eater", target: "Mew", actions: 1, expect: ["|move|p1a: Mr. Rime|Dream Eater|p2a: Mew"] },
  { id: "technician", species: "Grapploct", ability: "Technician", move: "Superpower", target: "Mew", actions: 1, expect: ["|move|p1a: Grapploct|Superpower|p2a: Mew"] },
  { id: "torrent", species: "Inteleon", ability: "Torrent", move: "Hydro Pump", target: "Mew", actions: 1, expect: ["|move|p1a: Inteleon|Hydro Pump|p2a: Mew"] },
  { id: "toughclaws", species: "Perrserker", ability: "Tough Claws", move: "Iron Head", target: "Mew", actions: 1, expect: ["|move|p1a: Perrserker|Iron Head|p2a: Mew"] },
  { id: "transistor", species: "Regieleki", ability: "Transistor", move: "Thunderbolt", target: "Mew", actions: 1, expect: ["|move|p1a: Regieleki|Thunderbolt|p2a: Mew"] },
  { id: "unburden", species: "Thievul", ability: "Unburden", move: "Psychic", target: "Mew", actions: 1, expect: ["|move|p1a: Thievul|Psychic|p2a: Mew"] },
  { id: "unnerve", species: "Calyrex", ability: "Unnerve", move: "Leaf Storm", target: "Mew", actions: 1, expect: ["|-ability|p1a: Calyrex|Unnerve","|move|p1a: Calyrex|Leaf Storm|p2a: Mew"] },
  { id: "unseenfist", species: "Urshifu", ability: "Unseen Fist", move: "Superpower", target: "Mew", actions: 1, expect: ["|move|p1a: Urshifu|Superpower|p2a: Mew"] },
  { id: "voltabsorb", species: "Arctozolt", ability: "Volt Absorb", move: "Bolt Beak", target: "Mew", actions: 1, expect: ["|move|p1a: Arctozolt|Bolt Beak|p2a: Mew"] },
  { id: "wanderingspirit", species: "Runerigus", ability: "Wandering Spirit", move: "Earthquake", target: "Mew", actions: 1, expect: ["|move|p1a: Runerigus|Earthquake|p2a: Mew"] },
  { id: "waterabsorb", species: "Arctovish", ability: "Water Absorb", move: "Fishious Rend", target: "Mew", actions: 1, expect: ["|move|p1a: Arctovish|Fishious Rend|p2a: Mew"] },
  { id: "weakarmor", species: "Cursola", ability: "Weak Armor", move: "Hex", target: "Mew", actions: 1, expect: ["|move|p1a: Cursola|Hex|p2a: Mew"] },
];

export function createGen8Mechanics(): MechanicsDefinition[] {
  const moves = MOVES.map((row) =>
    gen8({
      id: `gen8-move-${row.id}`,
      covers: [`gen8/move:${row.id}`],
      note: `${row.name} executes under Gen 8 rules.`,
      sides: { p1: [mon(row.user, [row.name])], p2: [mon(row.target, ['Splash'])] },
      actions: Array.from({ length: row.actions }, () => m(0)),
      expect: row.expect.map((line) => P(line)),
    }),
  );
  const abilities = ABILITIES.map((row) =>
    gen8({
      id: `gen8-ability-${row.id}`,
      covers: [`gen8/ability:${row.id}`],
      note: `${row.ability} is on the field when ${row.species} moves, under Gen 8 rules.`,
      sides: {
        p1: [mon(row.species, [row.move], { ability: row.ability })],
        p2: [mon(row.target, ['Splash'])],
      },
      actions: Array.from({ length: row.actions }, () => m(0)),
      expect: row.expect.map((line) => P(line)),
    }),
  );
  const items: MechanicsDefinition[] = [
    gen8({
      id: 'gen8-item-leftovers',
      covers: ['gen8/item:leftovers'],
      note: 'Leftovers restores HP at the end of the turn.',
      sides: {
        p1: [mon('Snorlax', ['Splash'], { item: 'Leftovers' })],
        p2: [mon('Mew', ['Seismic Toss'])],
      },
      actions: [m(0)],
      expect: [P('|-heal|p1a: Snorlax|')],
    }),
    gen8({
      id: 'gen8-item-lifeorb',
      covers: ['gen8/item:lifeorb'],
      note: 'Life Orb boosts the hit and chips the holder.',
      sides: {
        p1: [mon('Mew', ['Tackle'], { item: 'Life Orb' })],
        p2: [mon('Blissey', ['Splash'])],
      },
      actions: [m(0)],
      expect: [P('|move|p1a: Mew|Tackle|p2a: Blissey'), P('|-damage|p1a: Mew|')],
    }),
    gen8({
      id: 'gen8-item-choiceband',
      covers: ['gen8/item:choiceband'],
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
    gen8({
      id: 'gen8-item-choicespecs',
      covers: ['gen8/item:choicespecs'],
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
    gen8({
      id: 'gen8-item-choicescarf',
      covers: ['gen8/item:choicescarf'],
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
    gen8({
      id: 'gen8-item-blacksludge',
      covers: ['gen8/item:blacksludge'],
      note: 'Black Sludge heals a Poison holder at the end of the turn.',
      sides: {
        p1: [mon('Weezing-Galar', ['Splash'], { ability: 'Levitate', item: 'Black Sludge' })],
        p2: [mon('Mew', ['Seismic Toss'])],
      },
      actions: [m(0)],
      expect: [P('|-heal|p1a: Weezing|')],
    }),
  ];
  return [...moves, ...abilities, ...items];
}
