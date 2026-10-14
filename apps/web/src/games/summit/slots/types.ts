import type { ComponentType } from 'react';
import type { HpBoxProps } from './hp-box.js';
import type { MoveInfoProps } from './move-info.js';
import type { MoveMenuProps } from './move-menu.js';
import type { PartyPipsProps } from './party-pips.js';
import type { ResultSheetProps } from './result-sheet.js';
import type { LeaderboardRowProps, ReplayScrubberProps, TrainerCardProps } from './small-slots.js';
import type { SpriteProps } from './sprite.js';
import type { StageProps } from './stage.js';
import type { SwitchSheetProps } from './switch-sheet.js';
import type { TeamCardProps } from './team-card.js';
import type { TextBoxProps } from './text-box.js';

/**
 * Every visual slot. Slots are pure (props only, no battle logic), so a skin
 * can replace any of them without touching the engine.
 */
export interface SlotComponents {
  Stage: ComponentType<StageProps>;
  Sprite: ComponentType<SpriteProps>;
  HpBox: ComponentType<HpBoxProps>;
  PartyPips: ComponentType<PartyPipsProps>;
  TextBox: ComponentType<TextBoxProps>;
  MoveMenu: ComponentType<MoveMenuProps>;
  MoveInfo: ComponentType<MoveInfoProps>;
  SwitchSheet: ComponentType<SwitchSheetProps>;
  ResultSheet: ComponentType<ResultSheetProps>;
  TeamCard: ComponentType<TeamCardProps>;
  TrainerCard: ComponentType<TrainerCardProps>;
  LeaderboardRow: ComponentType<LeaderboardRowProps>;
  ReplayScrubber: ComponentType<ReplayScrubberProps>;
}

export type {
  HpBoxProps,
  LeaderboardRowProps,
  MoveInfoProps,
  MoveMenuProps,
  PartyPipsProps,
  ReplayScrubberProps,
  ResultSheetProps,
  SpriteProps,
  StageProps,
  SwitchSheetProps,
  TeamCardProps,
  TextBoxProps,
  TrainerCardProps,
};
