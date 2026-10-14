import type { SlotComponents } from '../slots/types.js';
import './encore/tokens.css';
import './gba-classic/tokens.css';
import './gen5-animated/tokens.css';

/**
 * A skin is a token sheet (class name scoping all --summit-* variables), a
 * sprite style and optional slot overrides. Reskinning never touches the
 * battle logic: slots only receive props.
 */
export interface SummitSkin {
  id: string;
  name: string;
  className: string;
  /** Sprite style key from the sprite manifest (`gen3`, later `gen5ani`, ...). */
  spriteStyle: string;
  components?: Partial<SlotComponents>;
}

export const SKINS: Readonly<Record<string, SummitSkin>> = {
  encore: {
    id: 'encore',
    name: 'Encore',
    className: 'summit-skin--encore',
    spriteStyle: 'gen3',
  },
  // v1.2 skins layer on the encore tokens and override only what changes.
  'gba-classic': {
    id: 'gba-classic',
    name: 'GBA classic',
    className: 'summit-skin--encore summit-skin--gba-classic',
    spriteStyle: 'gen3',
  },
  'gen5-animated': {
    id: 'gen5-animated',
    name: 'Gen 5 animated',
    className: 'summit-skin--encore summit-skin--gen5-animated',
    spriteStyle: 'gen5ani',
  },
};

export const DEFAULT_SKIN = 'encore';

export function getSkin(id: string | undefined): SummitSkin {
  return (id && SKINS[id]) || SKINS[DEFAULT_SKIN]!;
}

export function listSkins(): SummitSkin[] {
  return Object.values(SKINS);
}
