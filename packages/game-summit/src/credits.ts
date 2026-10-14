/**
 * Credits and notices for Summit's About and Terms pages (ADR 0003 addendum:
 * keep a "not affiliated" notice plus engine and sprite credits). Shipped
 * copy: ASCII hyphens only.
 */
export interface SummitCredit {
  name: string;
  role: string;
  license: string;
  notice: string;
  url: string;
}

export const SUMMIT_NOT_AFFILIATED =
  'Summit is an unofficial fan game on Encore. It is not affiliated with, endorsed, sponsored or approved by Nintendo, Creatures Inc., GAME FREAK inc. or The Pokémon Company. Pokémon and Pokémon character names are trademarks of Nintendo.';

export const SUMMIT_CREDITS: readonly SummitCredit[] = [
  {
    name: 'Pokémon Showdown sprite archive',
    role: 'Pokémon, trainer, item, type and category sprites, mirrored and served by Encore',
    license: 'Sprite artwork belongs to its respective owners',
    notice:
      'Sprites come from the Pokémon Showdown sprite archive (play.pokemonshowdown.com/sprites). Original artwork is (c) Nintendo, Creatures Inc. and GAME FREAK inc.',
    url: 'https://play.pokemonshowdown.com/sprites/',
  },
  {
    name: 'PokeAPI sprites',
    role: 'Fallback Pokémon sprites (FireRed and LeafGreen)',
    license: 'Sprite artwork belongs to its respective owners',
    notice: 'Fallback sprites come from the PokeAPI sprites repository.',
    url: 'https://github.com/PokeAPI/sprites',
  },
  {
    name: '@pkmn/sim',
    role: 'Battle engine (Pokémon Showdown simulator)',
    license: 'MIT License',
    notice:
      'Copyright (c) 2011-2026 Guangcong Luo and other contributors. Used under the MIT License.',
    url: 'https://github.com/pkmn/ps',
  },
  {
    name: '@pkmn/img',
    role: 'Sprite naming and lookup rules (asset tooling)',
    license: 'MIT License',
    notice: 'Copyright (c) the pkmn contributors. Used under the MIT License.',
    url: 'https://github.com/pkmn/ps',
  },
  {
    name: '@smogon/calc',
    role: 'Damage calculator (development comparison tooling)',
    license: 'MIT License',
    notice: 'Copyright (c) the Smogon damage calculator contributors. Used under the MIT License.',
    url: 'https://github.com/smogon/damage-calc',
  },
];

/** Plain-text block for About/Terms. */
export const SUMMIT_CREDITS_TEXT = [
  SUMMIT_NOT_AFFILIATED,
  '',
  ...SUMMIT_CREDITS.map((c) => `${c.name} - ${c.role}. ${c.notice} (${c.license}; ${c.url})`),
].join('\n');
