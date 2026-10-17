/**
 * Gen 7 mechanics fixtures (test-only). Every ability, item and move the
 * Alola pool uses, on the simulator gen7 ruleset. Seeds are pinned in
 * goldens.json by `npm run summit:mechanics -- --update --only=gen7-`.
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

const gen7 = (definition: Omit<MechanicsDefinition, 'ruleset'>): MechanicsDefinition => ({
  ruleset: 'gen7',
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
  { id: "accelerock", name: "Accelerock", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Accelerock|p2a: Mew"] },
  { id: "aerialace", name: "Aerial Ace", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Aerial Ace|p2a: Mew"] },
  { id: "aircutter", name: "Air Cutter", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Air Cutter|p2a: Mew"] },
  { id: "airslash", name: "Air Slash", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Air Slash|p2a: Mew"] },
  { id: "anchorshot", name: "Anchor Shot", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Anchor Shot|p2a: Mew"] },
  { id: "ancientpower", name: "Ancient Power", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Ancient Power|p2a: Mew"] },
  { id: "aquatail", name: "Aqua Tail", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Aqua Tail|p2a: Mew"] },
  { id: "bite", name: "Bite", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Bite|p2a: Mew"] },
  { id: "bravebird", name: "Brave Bird", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Brave Bird|p2a: Mew"] },
  { id: "brickbreak", name: "Brick Break", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Brick Break|p2a: Mew"] },
  { id: "bugbuzz", name: "Bug Buzz", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Bug Buzz|p2a: Mew"] },
  { id: "bulkup", name: "Bulk Up", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Bulk Up|p1a: Mew"] },
  { id: "bulldoze", name: "Bulldoze", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Bulldoze|p2a: Mew"] },
  { id: "calmmind", name: "Calm Mind", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Calm Mind|p1a: Mew"] },
  { id: "closecombat", name: "Close Combat", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Close Combat|p2a: Mew"] },
  { id: "confusion", name: "Confusion", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Confusion|p2a: Mew"] },
  { id: "crunch", name: "Crunch", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Crunch|p2a: Mew"] },
  { id: "darkestlariat", name: "Darkest Lariat", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Darkest Lariat|p2a: Mew"] },
  { id: "dazzlinggleam", name: "Dazzling Gleam", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Dazzling Gleam|p2a: Mew"] },
  { id: "discharge", name: "Discharge", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Discharge|p2a: Mew"] },
  { id: "doubleedge", name: "Double-Edge", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Double-Edge|p2a: Mew"] },
  { id: "dracometeor", name: "Draco Meteor", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Draco Meteor|p2a: Mew"] },
  { id: "dragonclaw", name: "Dragon Claw", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Dragon Claw|p2a: Mew"] },
  { id: "dragonpulse", name: "Dragon Pulse", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Dragon Pulse|p2a: Mew"] },
  { id: "drainingkiss", name: "Draining Kiss", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Draining Kiss|p2a: Mew"] },
  { id: "dreameater", name: "Dream Eater", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Dream Eater|p2a: Mew"] },
  { id: "drillpeck", name: "Drill Peck", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Drill Peck|p2a: Mew"] },
  { id: "earthpower", name: "Earth Power", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Earth Power|p2a: Mew"] },
  { id: "earthquake", name: "Earthquake", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Earthquake|p2a: Mew"] },
  { id: "energyball", name: "Energy Ball", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Energy Ball|p2a: Mew"] },
  { id: "extrasensory", name: "Extrasensory", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Extrasensory|p2a: Mew"] },
  { id: "facade", name: "Facade", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Facade|p2a: Mew"] },
  { id: "fireblast", name: "Fire Blast", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Fire Blast|p2a: Mew"] },
  { id: "firepunch", name: "Fire Punch", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Fire Punch|p2a: Mew"] },
  { id: "flamethrower", name: "Flamethrower", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Flamethrower|p2a: Mew"] },
  { id: "flareblitz", name: "Flare Blitz", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Flare Blitz|p2a: Mew"] },
  { id: "flashcannon", name: "Flash Cannon", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Flash Cannon|p2a: Mew"] },
  { id: "focusblast", name: "Focus Blast", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Focus Blast|p2a: Mew|[miss]"] },
  { id: "freezedry", name: "Freeze-Dry", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Freeze-Dry|p2a: Mew"] },
  { id: "gigadrain", name: "Giga Drain", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Giga Drain|p2a: Mew"] },
  { id: "growth", name: "Growth", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Growth|p1a: Mew"] },
  { id: "gunkshot", name: "Gunk Shot", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Gunk Shot|p2a: Mew"] },
  { id: "hammerarm", name: "Hammer Arm", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Hammer Arm|p2a: Mew"] },
  { id: "highhorsepower", name: "High Horsepower", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|High Horsepower|p2a: Mew"] },
  { id: "highjumpkick", name: "High Jump Kick", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|High Jump Kick|p2a: Mew"] },
  { id: "hornleech", name: "Horn Leech", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Horn Leech|p2a: Mew"] },
  { id: "hydropump", name: "Hydro Pump", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Hydro Pump|p2a: Mew"] },
  { id: "hyperfang", name: "Hyper Fang", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Hyper Fang|p2a: Mew"] },
  { id: "hypervoice", name: "Hyper Voice", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Hyper Voice|p2a: Mew"] },
  { id: "icebeam", name: "Ice Beam", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Ice Beam|p2a: Mew"] },
  { id: "icehammer", name: "Ice Hammer", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Ice Hammer|p2a: Mew"] },
  { id: "icepunch", name: "Ice Punch", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Ice Punch|p2a: Mew"] },
  { id: "iciclecrash", name: "Icicle Crash", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Icicle Crash|p2a: Mew"] },
  { id: "ironhead", name: "Iron Head", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Iron Head|p2a: Mew"] },
  { id: "jumpkick", name: "Jump Kick", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Jump Kick|p2a: Mew"] },
  { id: "knockoff", name: "Knock Off", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Knock Off|p2a: Mew"] },
  { id: "leafblade", name: "Leaf Blade", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Leaf Blade|p2a: Mew"] },
  { id: "leafstorm", name: "Leaf Storm", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Leaf Storm|p2a: Mew"] },
  { id: "leechlife", name: "Leech Life", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Leech Life|p2a: Mew"] },
  { id: "liquidation", name: "Liquidation", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Liquidation|p2a: Mew"] },
  { id: "lunge", name: "Lunge", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Lunge|p2a: Mew"] },
  { id: "moonblast", name: "Moonblast", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Moonblast|p2a: Mew"] },
  { id: "moongeistbeam", name: "Moongeist Beam", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Moongeist Beam|p2a: Mew"] },
  { id: "muddywater", name: "Muddy Water", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Muddy Water|p2a: Mew"] },
  { id: "nastyplot", name: "Nasty Plot", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Nasty Plot|p1a: Mew"] },
  { id: "overheat", name: "Overheat", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Overheat|p2a: Mew"] },
  { id: "petalblizzard", name: "Petal Blizzard", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Petal Blizzard|p2a: Mew"] },
  { id: "poisonjab", name: "Poison Jab", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Poison Jab|p2a: Mew"] },
  { id: "pollenpuff", name: "Pollen Puff", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Pollen Puff|p2a: Mew"] },
  { id: "powergem", name: "Power Gem", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Power Gem|p2a: Mew"] },
  { id: "powerwhip", name: "Power Whip", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Power Whip|p2a: Mew"] },
  { id: "protect", name: "Protect", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Protect|p1a: Mew"] },
  { id: "psychic", name: "Psychic", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Psychic|p2a: Mew"] },
  { id: "psychicfangs", name: "Psychic Fangs", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Psychic Fangs|p2a: Mew"] },
  { id: "psyshock", name: "Psyshock", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Psyshock|p2a: Mew"] },
  { id: "quiverdance", name: "Quiver Dance", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Quiver Dance|p1a: Mew"] },
  { id: "razorleaf", name: "Razor Leaf", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Razor Leaf|p2a: Mew"] },
  { id: "recover", name: "Recover", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Recover||[still]"] },
  { id: "revelationdance", name: "Revelation Dance", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Revelation Dance|p2a: Mew"] },
  { id: "rockslide", name: "Rock Slide", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Rock Slide|p2a: Mew"] },
  { id: "rocktomb", name: "Rock Tomb", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Rock Tomb|p2a: Mew"] },
  { id: "round", name: "Round", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Round|p2a: Mew"] },
  { id: "sacredsword", name: "Sacred Sword", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Sacred Sword|p2a: Mew"] },
  { id: "scald", name: "Scald", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Scald|p2a: Mew"] },
  { id: "seedbomb", name: "Seed Bomb", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Seed Bomb|p2a: Mew"] },
  { id: "shadowball", name: "Shadow Ball", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Shadow Ball|p2a: Mew"] },
  { id: "shadowbone", name: "Shadow Bone", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Shadow Bone|p2a: Mew"] },
  { id: "shadowclaw", name: "Shadow Claw", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Shadow Claw|p2a: Mew"] },
  { id: "shadowsneak", name: "Shadow Sneak", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Shadow Sneak|p2a: Mew"] },
  { id: "signalbeam", name: "Signal Beam", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Signal Beam|p2a: Mew"] },
  { id: "silverwind", name: "Silver Wind", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Silver Wind|p2a: Mew"] },
  { id: "sludgebomb", name: "Sludge Bomb", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Sludge Bomb|p2a: Mew"] },
  { id: "sludgewave", name: "Sludge Wave", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Sludge Wave|p2a: Mew"] },
  { id: "smartstrike", name: "Smart Strike", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Smart Strike|p2a: Mew"] },
  { id: "spark", name: "Spark", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Spark|p2a: Mew"] },
  { id: "sparklingaria", name: "Sparkling Aria", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Sparkling Aria|p2a: Mew"] },
  { id: "spectralthief", name: "Spectral Thief", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Spectral Thief|p2a: Mew"] },
  { id: "spiritshackle", name: "Spirit Shackle", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Spirit Shackle|p2a: Mew"] },
  { id: "stompingtantrum", name: "Stomping Tantrum", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Stomping Tantrum|p2a: Mew"] },
  { id: "stoneedge", name: "Stone Edge", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Stone Edge|p2a: Mew"] },
  { id: "substitute", name: "Substitute", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Substitute|p1a: Mew"] },
  { id: "suckerpunch", name: "Sucker Punch", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Sucker Punch||[still]"] },
  { id: "sunsteelstrike", name: "Sunsteel Strike", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Sunsteel Strike|p2a: Mew"] },
  { id: "superpower", name: "Superpower", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Superpower|p2a: Mew"] },
  { id: "surf", name: "Surf", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Surf|p2a: Mew"] },
  { id: "swordsdance", name: "Swords Dance", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Swords Dance|p1a: Mew"] },
  { id: "takedown", name: "Take Down", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Take Down|p2a: Mew"] },
  { id: "throatchop", name: "Throat Chop", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Throat Chop|p2a: Mew"] },
  { id: "thunderbolt", name: "Thunderbolt", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Thunderbolt|p2a: Mew"] },
  { id: "thunderpunch", name: "Thunder Punch", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Thunder Punch|p2a: Mew"] },
  { id: "toxic", name: "Toxic", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Toxic|p2a: Mew"] },
  { id: "triattack", name: "Tri Attack", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Tri Attack|p2a: Mew"] },
  { id: "tropkick", name: "Trop Kick", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Trop Kick|p2a: Mew"] },
  { id: "uproar", name: "Uproar", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Uproar|p2a: Mew"] },
  { id: "venoshock", name: "Venoshock", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Venoshock|p2a: Mew"] },
  { id: "voltswitch", name: "Volt Switch", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Volt Switch|p2a: Mew"] },
  { id: "waterfall", name: "Waterfall", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Waterfall|p2a: Mew"] },
  { id: "wildcharge", name: "Wild Charge", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Wild Charge|p2a: Mew"] },
  { id: "woodhammer", name: "Wood Hammer", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Wood Hammer|p2a: Mew"] },
  { id: "zapcannon", name: "Zap Cannon", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Zap Cannon|p2a: Mew|[miss]"] },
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
  { id: "adaptability", species: "Gumshoos", ability: "Adaptability", move: "Facade", target: "Mew", actions: 1, expect: ["|move|p1a: Gumshoos|Facade|p2a: Mew"] },
  { id: "beastboost", species: "Blacephalon", ability: "Beast Boost", move: "Overheat", target: "Mew", actions: 1, expect: ["|move|p1a: Blacephalon|Overheat|p2a: Mew"] },
  { id: "bulletproof", species: "Kommo-o", ability: "Bulletproof", move: "Superpower", target: "Mew", actions: 1, expect: ["|move|p1a: Kommo-o|Superpower|p2a: Mew"] },
  { id: "comatose", species: "Komala", ability: "Comatose", move: "Wood Hammer", target: "Mew", actions: 1, expect: ["|-ability|p1a: Komala|Comatose","|move|p1a: Komala|Wood Hammer|p2a: Mew"] },
  { id: "contrary", species: "Lurantis", ability: "Contrary", move: "Leaf Blade", target: "Mew", actions: 1, expect: ["|move|p1a: Lurantis|Leaf Blade|p2a: Mew"] },
  { id: "corrosion", species: "Salazzle", ability: "Corrosion", move: "Fire Blast", target: "Mew", actions: 1, expect: ["|move|p1a: Salazzle|Fire Blast|p2a: Mew"] },
  { id: "cursedbody", species: "Marowak-Alola", ability: "Cursed Body", move: "Shadow Bone", target: "Mew", actions: 1, expect: ["|move|p1a: Marowak|Shadow Bone|p2a: Mew"] },
  { id: "dancer", species: "Oricorio", ability: "Dancer", move: "Air Slash", target: "Mew", actions: 1, expect: ["|move|p1a: Oricorio|Air Slash|p2a: Mew"] },
  { id: "disguise", species: "Mimikyu", ability: "Disguise", move: "Wood Hammer", target: "Mew", actions: 1, expect: ["|move|p1a: Mimikyu|Wood Hammer|p2a: Mew"] },
  { id: "electricsurge", species: "Tapu Koko", ability: "Electric Surge", move: "Wild Charge", target: "Mew", actions: 1, expect: ["|move|p1a: Tapu Koko|Wild Charge|p2a: Mew"] },
  { id: "emergencyexit", species: "Golisopod", ability: "Emergency Exit", move: "Liquidation", target: "Mew", actions: 1, expect: ["|move|p1a: Golisopod|Liquidation|p2a: Mew"] },
  { id: "fluffy", species: "Bewear", ability: "Fluffy", move: "Double-Edge", target: "Mew", actions: 1, expect: ["|move|p1a: Bewear|Double-Edge|p2a: Mew"] },
  { id: "frisk", species: "Exeggutor-Alola", ability: "Frisk", move: "Draco Meteor", target: "Mew", actions: 1, expect: ["|move|p1a: Exeggutor|Draco Meteor|p2a: Mew"] },
  { id: "fullmetalbody", species: "Solgaleo", ability: "Full Metal Body", move: "Sunsteel Strike", target: "Mew", actions: 1, expect: ["|move|p1a: Solgaleo|Sunsteel Strike|p2a: Mew"] },
  { id: "galvanize", species: "Golem-Alola", ability: "Galvanize", move: "Stone Edge", target: "Mew", actions: 1, expect: ["|move|p1a: Golem|Stone Edge|p2a: Mew"] },
  { id: "grassysurge", species: "Tapu Bulu", ability: "Grassy Surge", move: "Seed Bomb", target: "Mew", actions: 1, expect: ["|move|p1a: Tapu Bulu|Seed Bomb|p2a: Mew"] },
  { id: "honeygather", species: "Ribombee", ability: "Honey Gather", move: "Bug Buzz", target: "Mew", actions: 1, expect: ["|move|p1a: Ribombee|Bug Buzz|p2a: Mew"] },
  { id: "hypercutter", species: "Crabominable", ability: "Hyper Cutter", move: "Superpower", target: "Mew", actions: 1, expect: ["|move|p1a: Crabominable|Superpower|p2a: Mew"] },
  { id: "illuminate", species: "Shiinotic", ability: "Illuminate", move: "Energy Ball", target: "Mew", actions: 1, expect: ["|move|p1a: Shiinotic|Energy Ball|p2a: Mew"] },
  { id: "innardsout", species: "Pyukumuku", ability: "Innards Out", move: "Toxic", target: "Mew", actions: 1, expect: ["|move|p1a: Pyukumuku|Toxic|p2a: Mew"] },
  { id: "innerfocus", species: "Oranguru", ability: "Inner Focus", move: "Dream Eater", target: "Mew", actions: 1, expect: ["|move|p1a: Oranguru|Dream Eater|p2a: Mew"] },
  { id: "intimidate", species: "Incineroar", ability: "Intimidate", move: "Darkest Lariat", target: "Mew", actions: 1, expect: ["|-ability|p1a: Incineroar|Intimidate|boost","|move|p1a: Incineroar|Darkest Lariat|p2a: Mew"] },
  { id: "ironbarbs", species: "Togedemaru", ability: "Iron Barbs", move: "Wild Charge", target: "Mew", actions: 1, expect: ["|move|p1a: Togedemaru|Wild Charge|p2a: Mew"] },
  { id: "keeneye", species: "Lycanroc", ability: "Keen Eye", move: "Rock Slide", target: "Mew", actions: 1, expect: ["|move|p1a: Lycanroc|Rock Slide|p2a: Mew"] },
  { id: "levitate", species: "Vikavolt", ability: "Levitate", move: "Bug Buzz", target: "Mew", actions: 1, expect: ["|move|p1a: Vikavolt|Bug Buzz|p2a: Mew"] },
  { id: "liquidvoice", species: "Primarina", ability: "Liquid Voice", move: "Hydro Pump", target: "Mew", actions: 1, expect: ["|move|p1a: Primarina|Hydro Pump|p2a: Mew"] },
  { id: "mistysurge", species: "Tapu Fini", ability: "Misty Surge", move: "Moonblast", target: "Mew", actions: 1, expect: ["|move|p1a: Tapu Fini|Moonblast|p2a: Mew"] },
  { id: "overgrow", species: "Decidueye", ability: "Overgrow", move: "Seed Bomb", target: "Mew", actions: 1, expect: ["|move|p1a: Decidueye|Seed Bomb|p2a: Mew"] },
  { id: "owntempo", species: "Mudsdale", ability: "Own Tempo", move: "Earthquake", target: "Mew", actions: 1, expect: ["|move|p1a: Mudsdale|Earthquake|p2a: Mew"] },
  { id: "poisontouch", species: "Muk-Alola", ability: "Poison Touch", move: "Gunk Shot", target: "Mew", actions: 1, expect: ["|move|p1a: Muk|Gunk Shot|p2a: Mew"] },
  { id: "prismarmor", species: "Necrozma", ability: "Prism Armor", move: "Psychic", target: "Mew", actions: 1, expect: ["|move|p1a: Necrozma|Psychic|p2a: Mew"] },
  { id: "psychicsurge", species: "Tapu Lele", ability: "Psychic Surge", move: "Psychic", target: "Mew", actions: 1, expect: ["|move|p1a: Tapu Lele|Psychic|p2a: Mew"] },
  { id: "queenlymajesty", species: "Tsareena", ability: "Queenly Majesty", move: "Power Whip", target: "Mew", actions: 1, expect: ["|move|p1a: Tsareena|Power Whip|p2a: Mew"] },
  { id: "receiver", species: "Passimian", ability: "Receiver", move: "Superpower", target: "Mew", actions: 1, expect: ["|move|p1a: Passimian|Superpower|p2a: Mew"] },
  { id: "regenerator", species: "Toxapex", ability: "Regenerator", move: "Gunk Shot", target: "Mew", actions: 1, expect: ["|move|p1a: Toxapex|Gunk Shot|p2a: Mew"] },
  { id: "rkssystem", species: "Silvally", ability: "RKS System", move: "Hyper Voice", target: "Mew", actions: 1, expect: ["|move|p1a: Silvally|Hyper Voice|p2a: Mew"] },
  { id: "sandveil", species: "Dugtrio-Alola", ability: "Sand Veil", move: "Earthquake", target: "Mew", actions: 1, expect: ["|move|p1a: Dugtrio|Earthquake|p2a: Mew"] },
  { id: "sapsipper", species: "Drampa", ability: "Sap Sipper", move: "Hyper Voice", target: "Mew", actions: 1, expect: ["|move|p1a: Drampa|Hyper Voice|p2a: Mew"] },
  { id: "schooling", species: "Wishiwashi", ability: "Schooling", move: "Hydro Pump", target: "Mew", actions: 1, expect: ["|move|p1a: Wishiwashi|Hydro Pump|p2a: Mew"] },
  { id: "shadowshield", species: "Lunala", ability: "Shadow Shield", move: "Moongeist Beam", target: "Mew", actions: 1, expect: ["|move|p1a: Lunala|Moongeist Beam|p2a: Mew"] },
  { id: "shellarmor", species: "Turtonator", ability: "Shell Armor", move: "Draco Meteor", target: "Mew", actions: 1, expect: ["|move|p1a: Turtonator|Draco Meteor|p2a: Mew"] },
  { id: "shieldsdown", species: "Minior", ability: "Shields Down", move: "Ancient Power", target: "Mew", actions: 1, expect: ["|move|p1a: Minior|Ancient Power|p2a: Mew"] },
  { id: "skilllink", species: "Toucannon", ability: "Skill Link", move: "Drill Peck", target: "Mew", actions: 1, expect: ["|move|p1a: Toucannon|Drill Peck|p2a: Mew"] },
  { id: "slushrush", species: "Sandslash-Alola", ability: "Slush Rush", move: "Ice Punch", target: "Mew", actions: 1, expect: ["|move|p1a: Sandslash|Ice Punch|p2a: Mew"] },
  { id: "snowwarning", species: "Ninetales-Alola", ability: "Snow Warning", move: "Ice Beam", target: "Mew", actions: 1, expect: ["|-weather|Hail|[from] ability: Snow Warning|[of] p1a: Ninetales","|move|p1a: Ninetales|Ice Beam|p2a: Mew"] },
  { id: "soulheart", species: "Magearna", ability: "Soul-Heart", move: "Dazzling Gleam", target: "Mew", actions: 1, expect: ["|move|p1a: Magearna|Dazzling Gleam|p2a: Mew"] },
  { id: "steelworker", species: "Dhelmise", ability: "Steelworker", move: "Shadow Claw", target: "Mew", actions: 1, expect: ["|move|p1a: Dhelmise|Shadow Claw|p2a: Mew"] },
  { id: "strongjaw", species: "Bruxish", ability: "Strong Jaw", move: "Psychic Fangs", target: "Mew", actions: 1, expect: ["|move|p1a: Bruxish|Psychic Fangs|p2a: Mew"] },
  { id: "surgesurfer", species: "Raichu-Alola", ability: "Surge Surfer", move: "Thunderbolt", target: "Mew", actions: 1, expect: ["|move|p1a: Raichu|Thunderbolt|p2a: Mew"] },
  { id: "technician", species: "Marshadow", ability: "Technician", move: "Superpower", target: "Mew", actions: 1, expect: ["|move|p1a: Marshadow|Superpower|p2a: Mew"] },
  { id: "thickfat", species: "Raticate-Alola", ability: "Thick Fat", move: "Sucker Punch", target: "Mew", actions: 1, expect: ["|move|p1a: Raticate|Sucker Punch||[still]"] },
  { id: "triage", species: "Comfey", ability: "Triage", move: "Draining Kiss", target: "Mew", actions: 1, expect: ["|move|p1a: Comfey|Draining Kiss|p2a: Mew"] },
  { id: "voltabsorb", species: "Zeraora", ability: "Volt Absorb", move: "Wild Charge", target: "Mew", actions: 1, expect: ["|move|p1a: Zeraora|Wild Charge|p2a: Mew"] },
  { id: "waterbubble", species: "Araquanid", ability: "Water Bubble", move: "Liquidation", target: "Mew", actions: 1, expect: ["|move|p1a: Araquanid|Liquidation|p2a: Mew"] },
  { id: "watercompaction", species: "Palossand", ability: "Water Compaction", move: "Earth Power", target: "Mew", actions: 1, expect: ["|move|p1a: Palossand|Earth Power|p2a: Mew"] },
];

export function createGen7Mechanics(): MechanicsDefinition[] {
  const moves = MOVES.map((row) =>
    gen7({
      id: `gen7-move-${row.id}`,
      covers: [`gen7/move:${row.id}`],
      note: `${row.name} executes under Gen 7 rules.`,
      sides: { p1: [mon(row.user, [row.name])], p2: [mon(row.target, ['Splash'])] },
      actions: Array.from({ length: row.actions }, () => m(0)),
      expect: row.expect.map((line) => P(line)),
    }),
  );
  const abilities = ABILITIES.map((row) =>
    gen7({
      id: `gen7-ability-${row.id}`,
      covers: [`gen7/ability:${row.id}`],
      note: `${row.ability} is on the field when ${row.species} moves, under Gen 7 rules.`,
      sides: {
        p1: [mon(row.species, [row.move], { ability: row.ability })],
        p2: [mon(row.target, ['Splash'])],
      },
      actions: Array.from({ length: row.actions }, () => m(0)),
      expect: row.expect.map((line) => P(line)),
    }),
  );
  const items: MechanicsDefinition[] = [
    gen7({
      id: 'gen7-item-leftovers',
      covers: ['gen7/item:leftovers'],
      note: 'Leftovers restores HP at the end of the turn.',
      sides: {
        p1: [mon('Snorlax', ['Splash'], { item: 'Leftovers' })],
        p2: [mon('Mew', ['Seismic Toss'])],
      },
      actions: [m(0)],
      expect: [P('|-heal|p1a: Snorlax|')],
    }),
    gen7({
      id: 'gen7-item-lifeorb',
      covers: ['gen7/item:lifeorb'],
      note: 'Life Orb boosts the hit and chips the holder.',
      sides: {
        p1: [mon('Mew', ['Tackle'], { item: 'Life Orb' })],
        p2: [mon('Blissey', ['Splash'])],
      },
      actions: [m(0)],
      expect: [P('|move|p1a: Mew|Tackle|p2a: Blissey'), P('|-damage|p1a: Mew|')],
    }),
    gen7({
      id: 'gen7-item-choiceband',
      covers: ['gen7/item:choiceband'],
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
    gen7({
      id: 'gen7-item-choicespecs',
      covers: ['gen7/item:choicespecs'],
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
    gen7({
      id: 'gen7-item-choicescarf',
      covers: ['gen7/item:choicescarf'],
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
    gen7({
      id: 'gen7-item-blacksludge',
      covers: ['gen7/item:blacksludge'],
      note: 'Black Sludge heals a Poison holder at the end of the turn.',
      sides: {
        p1: [mon('Muk-Alola', ['Splash'], { ability: 'Poison Touch', item: 'Black Sludge' })],
        p2: [mon('Mew', ['Seismic Toss'])],
      },
      actions: [m(0)],
      expect: [P('|-heal|p1a: Muk|')],
    }),
  ];
  return [...moves, ...abilities, ...items];
}
