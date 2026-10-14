import { useEffect, useRef } from 'react';
import { hpPercent } from '../battle-view.js';
import { Sprite } from './sprite.js';
import { TypeBadge } from './type-badge.js';

export interface SwitchOption {
  slot: number;
  species: string;
  name: string;
  hp: number;
  maxhp: number;
  status: string;
  fainted: boolean;
  active: boolean;
  types: readonly string[];
}

export interface SwitchSheetProps {
  open: boolean;
  /** After a faint: no cancel and no give up until a Pokémon is chosen. */
  forced: boolean;
  party: readonly SwitchOption[];
  /** Slots the engine allows right now. */
  allowed: readonly number[];
  spriteStyle?: string;
  onPick: (slot: number) => void;
  onClose: () => void;
}

export function SwitchSheet({
  open,
  forced,
  party,
  allowed,
  spriteStyle,
  onPick,
  onClose,
}: SwitchSheetProps) {
  const list = useRef<HTMLUListElement | null>(null);
  useEffect(() => {
    if (open) list.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus();
  }, [open]);
  if (!open) return null;
  return (
    <div
      className="encore-sheet-backdrop summit-sheet-backdrop"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && !forced) onClose();
      }}
    >
      <div
        className="encore-sheet summit-switch"
        role="dialog"
        aria-modal="true"
        aria-labelledby="summit-switch-title"
      >
        <div className="encore-sheet__header">
          <h2 className="encore-sheet__title" id="summit-switch-title">
            {forced ? 'Choose your next Pokémon' : 'Switch Pokémon'}
          </h2>
          {forced ? (
            <p className="encore-sheet__lede">Your Pokémon fainted. Pick who goes in next.</p>
          ) : null}
        </div>
        <ul className="summit-switch__list" ref={list}>
          {party.map((mon) => (
            <li key={mon.slot}>
              <button
                type="button"
                className="summit-switch__option encore-focus-ring"
                disabled={!allowed.includes(mon.slot)}
                onClick={() => onPick(mon.slot)}
              >
                <Sprite
                  species={mon.species}
                  scale={1}
                  style={spriteStyle}
                  fainted={mon.fainted}
                  decorative
                  eager
                />
                <span className="summit-switch__name">{mon.name}</span>
                <span className="summit-switch__types">
                  {mon.types.map((type) => (
                    <TypeBadge key={type} type={type} small />
                  ))}
                </span>
                <span className="summit-switch__hp">
                  {mon.fainted
                    ? 'Fainted'
                    : mon.active
                      ? 'In battle'
                      : `${mon.hp}/${mon.maxhp} HP (${hpPercent(mon.hp, mon.maxhp)}%)`}
                </span>
              </button>
            </li>
          ))}
        </ul>
        {forced ? null : (
          <button
            type="button"
            className="summit-button summit-button--quiet encore-focus-ring"
            onClick={onClose}
          >
            Cancel
          </button>
        )}
      </div>
    </div>
  );
}
