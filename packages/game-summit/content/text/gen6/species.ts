import type { TextTable } from '../../../src/registry/schemas.js';

/** Gen 6 species blurbs, Encore voice. ASCII hyphens only. */
export default {
  aegislash:
    'Steel/Ghost. Bulky support. It changes between Shield and Blade forme when it attacks or uses King Shield.',
  aromatisse: 'Fairy. Bulky support. It may cure an ally status at the end of the turn.',
  aurorus: 'Rock/Ice. Bulky support. Normal moves become Ice and are 1.3x stronger.',
  avalugg: 'Ice. Bulky support. It cannot be confused.',
  barbaracle: 'Rock/Water. Physical attacker. Contact moves are 1.3x stronger.',
  carbink: 'Rock/Fairy. Bulky support. Other Pokémon cannot lower its stats.',
  chesnaught: 'Grass/Fighting. Physical attacker. Ball and bomb moves do not affect it.',
  clawitzer: 'Water. Special attacker. Aura and pulse moves are 1.5x stronger.',
  dedenne: 'Electric/Fairy. Special attacker. Eating a berry also heals 1/3 of its max HP.',
  delphox: 'Fire/Psychic. Special attacker. Fire moves are 1.5x stronger at 1/3 HP or less.',
  diancie: 'Rock/Fairy. Bulky support. Other Pokémon cannot lower its stats.',
  diggersby: 'Normal/Ground. Physical attacker. It may find an item at the end of the turn.',
  dragalge: 'Poison/Dragon. Bulky support. Same-type moves deal double damage instead of 1.5x.',
  florges:
    'Fairy. Special attacker. Ally Grass Pokémon cannot have their stats lowered or be given a status.',
  furfrou: 'Normal. Physical attacker. Its Defense is doubled.',
  gogoat: 'Grass. Physical attacker. Grass moves do nothing to it and raise its Attack.',
  goodra: 'Dragon. Special attacker. Grass moves do nothing to it and raise its Attack.',
  gourgeist: 'Ghost/Grass. Physical attacker. It may find an item at the end of the turn.',
  greninja:
    'Water/Dark. Special attacker. Its type changes to the type of the move it is about to use.',
  hawlucha: 'Fighting/Flying. Physical attacker. Speed doubles when it loses its held item.',
  heliolisk:
    'Electric/Normal. Special attacker. Water moves heal it. Fire moves deal 1.25x damage, and rain heals it.',
  hoopa: 'Psychic/Ghost. Special attacker. It steals the foe held item when it hits with a move.',
  klefki: 'Steel/Fairy. Special attacker. Its status moves go before most attacks.',
  malamar: 'Dark/Psychic. Physical attacker. Stat changes on it are reversed.',
  meowstic: 'Psychic. Special attacker. Its status moves go before most attacks.',
  noivern: 'Flying/Dragon. Special attacker. Its moves pass through screens and substitutes.',
  pangoro: 'Fighting/Dark. Physical attacker. Punching moves are 1.2x stronger.',
  pyroar: 'Fire/Normal. Special attacker. Attack rises by 1 stage each time it scores a KO.',
  slurpuff: 'Fairy. Special attacker. Speed doubles when it loses its held item.',
  sylveon: 'Fairy. Bulky support. Normal moves become Fairy and are 1.3x stronger.',
  talonflame: 'Fire/Flying. Physical attacker. Its Flying moves go first while it is at full HP.',
  trevenant: 'Ghost/Grass. Bulky support. Its status is cured when it switches out.',
  tyrantrum: 'Rock/Dragon. Physical attacker. Biting moves are 1.5x stronger.',
  vivillon: 'Bug/Flying. Special attacker. Added effects of moves that hit it do not occur.',
  volcanion: 'Fire/Water. Special attacker. Water moves heal it instead of dealing damage.',
  xerneas:
    'Fairy. Special attacker. Fairy moves from anyone deal 1.33x damage while it is in play.',
  yveltal:
    'Dark/Flying. Special attacker. Dark moves from anyone deal 1.33x damage while it is in play.',
  zygarde:
    'Dragon/Ground. Physical attacker. Reverses Fairy Aura and Dark Aura while it is in play.',
} satisfies TextTable;
