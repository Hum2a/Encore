import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { hpPercent } from '../battle-view.js';
import { sortSwitchParty, type SwitchSort } from '../qol-wave.js';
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
  speed?: number;
}

export interface SwitchSheetProps {
  open: boolean;
  /** After a faint: no cancel and no give up until a Pokémon is chosen. */
  forced: boolean;
  party: readonly SwitchOption[];
  /** Slots the engine allows right now. */
  allowed: readonly number[];
  spriteStyle?: string;
  /** `view`: look at the team (summaries) without switching. */
  mode?: 'switch' | 'view';
  /** Full summary for a slot (moves, ability, item, stats), behind an Info toggle. */
  summary?: (slot: number) => ReactNode;
  /** Bench resist line vs the foe's last move (SU06). */
  resistNote?: string | null;
  onPick: (slot: number) => void;
  onClose: () => void;
}

export function SwitchSheet({
  open,
  forced,
  party,
  allowed,
  spriteStyle,
  mode = 'switch',
  summary,
  resistNote,
  onPick,
  onClose,
}: SwitchSheetProps) {
  const list = useRef<HTMLUListElement | null>(null);
  const [info, setInfo] = useState<number | null>(null);
  const [sort, setSort] = useState<SwitchSort>('party');
  const viewing = mode === 'view';
  const ordered = useMemo(() => sortSwitchParty(party, sort), [party, sort]);
  useEffect(() => {
    if (!open) return;
    const firstHealthy = party.find((mon) => allowed.includes(mon.slot) && !mon.fainted);
    const target =
      firstHealthy &&
      list.current?.querySelector<HTMLButtonElement>(
        `.summit-switch__option[data-slot="${firstHealthy.slot}"]:not(:disabled)`,
      );
    (
      target ??
      list.current?.querySelector<HTMLButtonElement>('.summit-switch__option:not(:disabled)')
    )?.focus();
  }, [open, allowed, party]);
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
            {forced ? 'Choose your next Pokémon' : viewing ? 'Your team' : 'Switch Pokémon'}
          </h2>
          {forced ? (
            <p className="encore-sheet__lede">Your Pokémon fainted. Pick who goes in next.</p>
          ) : null}
        </div>
        <div className="summit-switch__sort" role="group" aria-label="Sort the party">
          {(
            [
              ['party', 'Party order'],
              ['speed', 'Speed'],
              ['hp', 'HP'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className="summit-button summit-button--quiet encore-focus-ring"
              aria-pressed={sort === id}
              onClick={() => setSort(id)}
            >
              {label}
            </button>
          ))}
        </div>
        {resistNote ? (
          <p className="summit-switch__resist" role="note">
            {resistNote}
          </p>
        ) : null}
        <ul className="summit-switch__list" ref={list}>
          {ordered.map((mon) => (
            <li
              key={mon.slot}
              className={`summit-switch__row${mon.fainted ? ' summit-switch__row--fainted' : ''}`}
            >
              <button
                type="button"
                className="summit-switch__option encore-focus-ring"
                data-slot={mon.slot}
                disabled={viewing || !allowed.includes(mon.slot)}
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
              {summary ? (
                <button
                  type="button"
                  className="summit-switch__info encore-focus-ring"
                  aria-expanded={info === mon.slot}
                  aria-controls={`summit-switch-info-${mon.slot}`}
                  onClick={() => setInfo((current) => (current === mon.slot ? null : mon.slot))}
                >
                  Info<span className="summit-visually-hidden"> about {mon.name}</span>
                </button>
              ) : null}
              {summary && info === mon.slot ? (
                <div className="summit-switch__summary" id={`summit-switch-info-${mon.slot}`}>
                  {summary(mon.slot)}
                </div>
              ) : null}
            </li>
          ))}
        </ul>
        {forced ? null : (
          <button
            type="button"
            className="summit-button summit-button--quiet encore-focus-ring"
            onClick={onClose}
          >
            {viewing ? 'Close' : 'Cancel'}
          </button>
        )}
      </div>
    </div>
  );
}
