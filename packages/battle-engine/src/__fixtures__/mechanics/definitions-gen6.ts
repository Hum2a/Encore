/**
 * Gen 6 mechanics fixtures (test-only). Every ability, item and move the
 * Kalos pool uses, on the simulator gen6 ruleset. Seeds are pinned in
 * goldens.json by `npm run summit:mechanics -- --update --only=gen6-`.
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

const gen6 = (definition: Omit<MechanicsDefinition, 'ruleset'>): MechanicsDefinition => ({
  ruleset: 'gen6',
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
  { id: "acrobatics", name: "Acrobatics", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Acrobatics|p2a: Mew"] },
  { id: "aerialace", name: "Aerial Ace", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Aerial Ace|p2a: Mew"] },
  { id: "airslash", name: "Air Slash", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Air Slash|p2a: Mew"] },
  { id: "ancientpower", name: "Ancient Power", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Ancient Power|p2a: Mew"] },
  { id: "aurorabeam", name: "Aurora Beam", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Aurora Beam|p2a: Mew"] },
  { id: "avalanche", name: "Avalanche", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Avalanche|p2a: Mew"] },
  { id: "blizzard", name: "Blizzard", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Blizzard|p2a: Mew|[miss]"] },
  { id: "boomburst", name: "Boomburst", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Boomburst|p2a: Mew"] },
  { id: "brickbreak", name: "Brick Break", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Brick Break|p2a: Mew"] },
  { id: "bubblebeam", name: "Bubble Beam", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Bubble Beam|p2a: Mew"] },
  { id: "bulkup", name: "Bulk Up", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Bulk Up|p1a: Mew"] },
  { id: "bulldoze", name: "Bulldoze", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Bulldoze|p2a: Mew"] },
  { id: "calmmind", name: "Calm Mind", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Calm Mind|p1a: Mew"] },
  { id: "crunch", name: "Crunch", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Crunch|p2a: Mew"] },
  { id: "darkpulse", name: "Dark Pulse", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Dark Pulse|p2a: Mew"] },
  { id: "dazzlinggleam", name: "Dazzling Gleam", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Dazzling Gleam|p2a: Mew"] },
  { id: "discharge", name: "Discharge", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Discharge|p2a: Mew"] },
  { id: "doubleedge", name: "Double-Edge", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Double-Edge|p2a: Mew"] },
  { id: "dracometeor", name: "Draco Meteor", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Draco Meteor|p2a: Mew"] },
  { id: "dragonbreath", name: "Dragon Breath", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Dragon Breath|p2a: Mew"] },
  { id: "dragonclaw", name: "Dragon Claw", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Dragon Claw|p2a: Mew"] },
  { id: "dragondance", name: "Dragon Dance", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Dragon Dance|p1a: Mew"] },
  { id: "dragonpulse", name: "Dragon Pulse", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Dragon Pulse|p2a: Mew"] },
  { id: "drainingkiss", name: "Draining Kiss", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Draining Kiss|p2a: Mew"] },
  { id: "drainpunch", name: "Drain Punch", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Drain Punch|p2a: Mew"] },
  { id: "dreameater", name: "Dream Eater", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Dream Eater|p2a: Mew"] },
  { id: "earthpower", name: "Earth Power", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Earth Power|p2a: Mew"] },
  { id: "earthquake", name: "Earthquake", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Earthquake|p2a: Mew"] },
  { id: "energyball", name: "Energy Ball", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Energy Ball|p2a: Mew"] },
  { id: "facade", name: "Facade", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Facade|p2a: Mew"] },
  { id: "fireblast", name: "Fire Blast", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Fire Blast|p2a: Mew"] },
  { id: "flamethrower", name: "Flamethrower", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Flamethrower|p2a: Mew"] },
  { id: "flareblitz", name: "Flare Blitz", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Flare Blitz|p2a: Mew"] },
  { id: "flashcannon", name: "Flash Cannon", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Flash Cannon|p2a: Mew"] },
  { id: "foulplay", name: "Foul Play", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Foul Play|p2a: Mew"] },
  { id: "freezedry", name: "Freeze-Dry", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Freeze-Dry|p2a: Mew"] },
  { id: "hammerarm", name: "Hammer Arm", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Hammer Arm|p2a: Mew"] },
  { id: "headbutt", name: "Headbutt", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Headbutt|p2a: Mew"] },
  { id: "highjumpkick", name: "High Jump Kick", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|High Jump Kick|p2a: Mew"] },
  { id: "honeclaws", name: "Hone Claws", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Hone Claws|p1a: Mew"] },
  { id: "hornleech", name: "Horn Leech", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Horn Leech|p2a: Mew"] },
  { id: "hurricane", name: "Hurricane", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Hurricane|p2a: Mew|[miss]"] },
  { id: "hydropump", name: "Hydro Pump", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Hydro Pump|p2a: Mew"] },
  { id: "hyperspacehole", name: "Hyperspace Hole", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Hyperspace Hole|p2a: Mew"] },
  { id: "hypervoice", name: "Hyper Voice", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Hyper Voice|p2a: Mew"] },
  { id: "landswrath", name: "Land's Wrath", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Land's Wrath|p2a: Mew"] },
  { id: "mirrorshot", name: "Mirror Shot", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Mirror Shot|p2a: Mew"] },
  { id: "muddywater", name: "Muddy Water", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Muddy Water|p2a: Mew"] },
  { id: "nastyplot", name: "Nasty Plot", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Nasty Plot|p1a: Mew"] },
  { id: "nightslash", name: "Night Slash", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Night Slash|p2a: Mew"] },
  { id: "oblivionwing", name: "Oblivion Wing", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Oblivion Wing|p2a: Mew"] },
  { id: "overheat", name: "Overheat", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Overheat|p2a: Mew"] },
  { id: "powergem", name: "Power Gem", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Power Gem|p2a: Mew"] },
  { id: "psybeam", name: "Psybeam", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Psybeam|p2a: Mew"] },
  { id: "psychic", name: "Psychic", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Psychic|p2a: Mew"] },
  { id: "psychocut", name: "Psycho Cut", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Psycho Cut|p2a: Mew"] },
  { id: "psyshock", name: "Psyshock", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Psyshock|p2a: Mew"] },
  { id: "quiverdance", name: "Quiver Dance", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Quiver Dance|p1a: Mew"] },
  { id: "razorleaf", name: "Razor Leaf", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Razor Leaf|p2a: Mew"] },
  { id: "razorshell", name: "Razor Shell", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Razor Shell|p2a: Mew"] },
  { id: "retaliate", name: "Retaliate", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Retaliate|p2a: Mew"] },
  { id: "round", name: "Round", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Round|p2a: Mew"] },
  { id: "scald", name: "Scald", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Scald|p2a: Mew"] },
  { id: "secretpower", name: "Secret Power", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Secret Power|p2a: Mew"] },
  { id: "seedbomb", name: "Seed Bomb", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Seed Bomb|p2a: Mew"] },
  { id: "shadowball", name: "Shadow Ball", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Shadow Ball|p2a: Mew"] },
  { id: "shadowclaw", name: "Shadow Claw", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Shadow Claw|p2a: Mew"] },
  { id: "shadowsneak", name: "Shadow Sneak", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Shadow Sneak|p2a: Mew"] },
  { id: "shockwave", name: "Shock Wave", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Shock Wave|p2a: Mew"] },
  { id: "signalbeam", name: "Signal Beam", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Signal Beam|p2a: Mew"] },
  { id: "sludgebomb", name: "Sludge Bomb", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Sludge Bomb|p2a: Mew"] },
  { id: "sludgewave", name: "Sludge Wave", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Sludge Wave|p2a: Mew"] },
  { id: "steameruption", name: "Steam Eruption", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Steam Eruption|p2a: Mew"] },
  { id: "stoneedge", name: "Stone Edge", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Stone Edge|p2a: Mew"] },
  { id: "strength", name: "Strength", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Strength|p2a: Mew"] },
  { id: "superpower", name: "Superpower", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Superpower|p2a: Mew"] },
  { id: "surf", name: "Surf", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Surf|p2a: Mew"] },
  { id: "swordsdance", name: "Swords Dance", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Swords Dance|p1a: Mew"] },
  { id: "thunder", name: "Thunder", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Thunder|p2a: Mew|[miss]"] },
  { id: "thunderbolt", name: "Thunderbolt", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Thunderbolt|p2a: Mew"] },
  { id: "voltswitch", name: "Volt Switch", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Volt Switch|p2a: Mew"] },
  { id: "woodhammer", name: "Wood Hammer", user: "Mew", target: "Mew", actions: 1, expect: ["|move|p1a: Mew|Wood Hammer|p2a: Mew"] },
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
  { id: "adaptability", species: "Dragalge", ability: "Adaptability", move: "Draco Meteor", target: "Mew", actions: 1, expect: ["|move|p1a: Dragalge|Draco Meteor|p2a: Mew"] },
  { id: "aurabreak", species: "Zygarde", ability: "Aura Break", move: "Land's Wrath", target: "Mew", actions: 1, expect: ["|-ability|p1a: Zygarde|Aura Break","|move|p1a: Zygarde|Land's Wrath|p2a: Mew"] },
  { id: "blaze", species: "Delphox", ability: "Blaze", move: "Overheat", target: "Mew", actions: 1, expect: ["|move|p1a: Delphox|Overheat|p2a: Mew"] },
  { id: "bulletproof", species: "Chesnaught", ability: "Bulletproof", move: "Wood Hammer", target: "Mew", actions: 1, expect: ["|move|p1a: Chesnaught|Wood Hammer|p2a: Mew"] },
  { id: "cheekpouch", species: "Dedenne", ability: "Cheek Pouch", move: "Thunderbolt", target: "Mew", actions: 1, expect: ["|move|p1a: Dedenne|Thunderbolt|p2a: Mew"] },
  { id: "clearbody", species: "Carbink", ability: "Clear Body", move: "Dazzling Gleam", target: "Mew", actions: 1, expect: ["|move|p1a: Carbink|Dazzling Gleam|p2a: Mew"] },
  { id: "contrary", species: "Malamar", ability: "Contrary", move: "Foul Play", target: "Mew", actions: 1, expect: ["|move|p1a: Malamar|Foul Play|p2a: Mew"] },
  { id: "darkaura", species: "Yveltal", ability: "Dark Aura", move: "Dark Pulse", target: "Mew", actions: 1, expect: ["|-ability|p1a: Yveltal|Dark Aura","|move|p1a: Yveltal|Dark Pulse|p2a: Mew"] },
  { id: "dryskin", species: "Heliolisk", ability: "Dry Skin", move: "Hyper Voice", target: "Mew", actions: 1, expect: ["|move|p1a: Heliolisk|Hyper Voice|p2a: Mew"] },
  { id: "fairyaura", species: "Xerneas", ability: "Fairy Aura", move: "Dazzling Gleam", target: "Mew", actions: 1, expect: ["|-ability|p1a: Xerneas|Fairy Aura","|move|p1a: Xerneas|Dazzling Gleam|p2a: Mew"] },
  { id: "flowerveil", species: "Florges", ability: "Flower Veil", move: "Dazzling Gleam", target: "Mew", actions: 1, expect: ["|move|p1a: Florges|Dazzling Gleam|p2a: Mew"] },
  { id: "furcoat", species: "Furfrou", ability: "Fur Coat", move: "Facade", target: "Mew", actions: 1, expect: ["|move|p1a: Furfrou|Facade|p2a: Mew"] },
  { id: "galewings", species: "Talonflame", ability: "Gale Wings", move: "Flare Blitz", target: "Mew", actions: 1, expect: ["|move|p1a: Talonflame|Flare Blitz|p2a: Mew"] },
  { id: "healer", species: "Aromatisse", ability: "Healer", move: "Dazzling Gleam", target: "Mew", actions: 1, expect: ["|move|p1a: Aromatisse|Dazzling Gleam|p2a: Mew"] },
  { id: "infiltrator", species: "Noivern", ability: "Infiltrator", move: "Draco Meteor", target: "Mew", actions: 1, expect: ["|move|p1a: Noivern|Draco Meteor|p2a: Mew"] },
  { id: "ironfist", species: "Pangoro", ability: "Iron Fist", move: "Foul Play", target: "Mew", actions: 1, expect: ["|move|p1a: Pangoro|Foul Play|p2a: Mew"] },
  { id: "magician", species: "Hoopa", ability: "Magician", move: "Psychic", target: "Mew", actions: 1, expect: ["|move|p1a: Hoopa|Psychic|p2a: Mew"] },
  { id: "megalauncher", species: "Clawitzer", ability: "Mega Launcher", move: "Surf", target: "Mew", actions: 1, expect: ["|move|p1a: Clawitzer|Surf|p2a: Mew"] },
  { id: "moxie", species: "Pyroar", ability: "Moxie", move: "Overheat", target: "Mew", actions: 1, expect: ["|move|p1a: Pyroar|Overheat|p2a: Mew"] },
  { id: "naturalcure", species: "Trevenant", ability: "Natural Cure", move: "Seed Bomb", target: "Mew", actions: 1, expect: ["|move|p1a: Trevenant|Seed Bomb|p2a: Mew"] },
  { id: "owntempo", species: "Avalugg", ability: "Own Tempo", move: "Superpower", target: "Mew", actions: 1, expect: ["|move|p1a: Avalugg|Superpower|p2a: Mew"] },
  { id: "pickup", species: "Diggersby", ability: "Pickup", move: "Strength", target: "Mew", actions: 1, expect: ["|move|p1a: Diggersby|Strength|p2a: Mew"] },
  { id: "pixilate", species: "Sylveon", ability: "Pixilate", move: "Dazzling Gleam", target: "Mew", actions: 1, expect: ["|move|p1a: Sylveon|Dazzling Gleam|p2a: Mew"] },
  { id: "prankster", species: "Klefki", ability: "Prankster", move: "Flash Cannon", target: "Mew", actions: 1, expect: ["|move|p1a: Klefki|Flash Cannon|p2a: Mew"] },
  { id: "protean", species: "Greninja", ability: "Protean", move: "Hydro Pump", target: "Mew", actions: 1, expect: ["|move|p1a: Greninja|Hydro Pump|p2a: Mew","|-start|p1a: Greninja|typechange|Water|[from] ability: Protean"] },
  { id: "refrigerate", species: "Aurorus", ability: "Refrigerate", move: "Freeze-Dry", target: "Mew", actions: 1, expect: ["|move|p1a: Aurorus|Freeze-Dry|p2a: Mew"] },
  { id: "sapsipper", species: "Gogoat", ability: "Sap Sipper", move: "Seed Bomb", target: "Mew", actions: 1, expect: ["|move|p1a: Gogoat|Seed Bomb|p2a: Mew"] },
  { id: "shielddust", species: "Vivillon", ability: "Shield Dust", move: "Signal Beam", target: "Mew", actions: 1, expect: ["|move|p1a: Vivillon|Signal Beam|p2a: Mew"] },
  { id: "stancechange", species: "Aegislash", ability: "Stance Change", move: "Flash Cannon", target: "Mew", actions: 1, expect: ["|move|p1a: Aegislash|Flash Cannon|p2a: Mew"] },
  { id: "strongjaw", species: "Tyrantrum", ability: "Strong Jaw", move: "Stone Edge", target: "Mew", actions: 1, expect: ["|move|p1a: Tyrantrum|Stone Edge|p2a: Mew"] },
  { id: "toughclaws", species: "Barbaracle", ability: "Tough Claws", move: "Superpower", target: "Mew", actions: 1, expect: ["|move|p1a: Barbaracle|Superpower|p2a: Mew"] },
  { id: "unburden", species: "Hawlucha", ability: "Unburden", move: "High Jump Kick", target: "Mew", actions: 1, expect: ["|move|p1a: Hawlucha|High Jump Kick|p2a: Mew"] },
  { id: "waterabsorb", species: "Volcanion", ability: "Water Absorb", move: "Overheat", target: "Mew", actions: 1, expect: ["|move|p1a: Volcanion|Overheat|p2a: Mew"] },
];

export function createGen6Mechanics(): MechanicsDefinition[] {
  const moves = MOVES.map((row) =>
    gen6({
      id: `gen6-move-${row.id}`,
      covers: [`gen6/move:${row.id}`],
      note: `${row.name} executes under Gen 6 rules.`,
      sides: { p1: [mon(row.user, [row.name])], p2: [mon(row.target, ['Splash'])] },
      actions: Array.from({ length: row.actions }, () => m(0)),
      expect: row.expect.map((line) => P(line)),
    }),
  );
  const abilities = ABILITIES.map((row) =>
    gen6({
      id: `gen6-ability-${row.id}`,
      covers: [`gen6/ability:${row.id}`],
      note: `${row.ability} is on the field when ${row.species} moves, under Gen 6 rules.`,
      sides: {
        p1: [mon(row.species, [row.move], { ability: row.ability })],
        p2: [mon(row.target, ['Splash'])],
      },
      actions: Array.from({ length: row.actions }, () => m(0)),
      expect: row.expect.map((line) => P(line)),
    }),
  );
  const items: MechanicsDefinition[] = [
    gen6({
      id: 'gen6-item-leftovers',
      covers: ['gen6/item:leftovers'],
      note: 'Leftovers restores HP at the end of the turn.',
      sides: {
        p1: [mon('Snorlax', ['Splash'], { item: 'Leftovers' })],
        p2: [mon('Mew', ['Seismic Toss'])],
      },
      actions: [m(0)],
      expect: [P('|-heal|p1a: Snorlax|')],
    }),
    gen6({
      id: 'gen6-item-lifeorb',
      covers: ['gen6/item:lifeorb'],
      note: 'Life Orb boosts the hit and chips the holder.',
      sides: {
        p1: [mon('Mew', ['Tackle'], { item: 'Life Orb' })],
        p2: [mon('Blissey', ['Splash'])],
      },
      actions: [m(0)],
      expect: [P('|move|p1a: Mew|Tackle|p2a: Blissey'), P('|-damage|p1a: Mew|')],
    }),
    gen6({
      id: 'gen6-item-choiceband',
      covers: ['gen6/item:choiceband'],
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
    gen6({
      id: 'gen6-item-choicespecs',
      covers: ['gen6/item:choicespecs'],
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
    gen6({
      id: 'gen6-item-choicescarf',
      covers: ['gen6/item:choicescarf'],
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
    gen6({
      id: 'gen6-item-blacksludge',
      covers: ['gen6/item:blacksludge'],
      note: 'Black Sludge heals a Poison holder at the end of the turn.',
      sides: {
        p1: [mon('Dragalge', ['Splash'], { ability: 'Poison Point', item: 'Black Sludge' })],
        p2: [mon('Mew', ['Seismic Toss'])],
      },
      actions: [m(0)],
      expect: [P('|-heal|p1a: Dragalge|')],
    }),
  ];
  return [...moves, ...abilities, ...items];
}
