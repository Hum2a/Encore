import { createContext, useContext } from 'react';
import { getSkin, type SummitSkin } from '../skins/index.js';
import { HpBox } from './hp-box.js';
import { MoveInfo } from './move-info.js';
import { MoveMenu } from './move-menu.js';
import { PartyPips } from './party-pips.js';
import { ResultSheet } from './result-sheet.js';
import { LeaderboardRow, ReplayScrubber, TrainerCard } from './small-slots.js';
import { Sprite } from './sprite.js';
import { Stage } from './stage.js';
import { SwitchSheet } from './switch-sheet.js';
import { TeamCard } from './team-card.js';
import { TextBox } from './text-box.js';
import type { SlotComponents } from './types.js';

export const DEFAULT_SLOTS: SlotComponents = {
  Stage,
  Sprite,
  HpBox,
  PartyPips,
  TextBox,
  MoveMenu,
  MoveInfo,
  SwitchSheet,
  ResultSheet,
  TeamCard,
  TrainerCard,
  LeaderboardRow,
  ReplayScrubber,
};

export interface SkinContextValue {
  skin: SummitSkin;
  slots: SlotComponents;
}

export const SkinContext = createContext<SkinContextValue>({
  skin: getSkin(undefined),
  slots: DEFAULT_SLOTS,
});

/** The active skin and its slots (defaults plus the skin's overrides). */
export function useSkin(): SkinContextValue {
  return useContext(SkinContext);
}
