import type { Rng } from '@encore/engine-core';
import type { Action } from '../types.js';
export interface ScoredMove {
  idx: number;
  min: number;
  max: number;
  accuracy: number;
  targetHp: number;
  status: boolean;
  effectiveness: number;
}
/** One Pokémon as an AI sees it (read from the simulator; no RNG). */
export interface AiMon {
  /** Original team slot. */
  slot: number;
  species: string;
  types: string[];
  baseStats: { hp: number; atk: number; def: number; spa: number; spd: number; spe: number };
  hp: number;
  maxhp: number;
  /** `''`, `brn`, `par`, `slp`, `frz`, `psn`, `tox`. */
  status: string;
  boosts: Record<string, number>;
  volatiles: string[];
  ability: string;
  /** No full turn on the field yet (Fake Out works). */
  firstTurn: boolean;
  lastMove: string;
}

/** Static data for one of the active Pokémon's move slots. */
export interface AiMoveInfo {
  idx: number;
  id: string;
  type: string;
  category: 'Physical' | 'Special' | 'Status';
  basePower: number;
  disabled: boolean;
  /** Major status the move inflicts (`brn`, `par`, `slp`, `psn`, `tox`) or `''`. */
  status: string;
  /** Volatile it applies to the target (`confusion`, `leechseed`, `curse`) or `''`. */
  volatileStatus: string;
  /** Positive self boosts (setup moves). */
  selfBoosts: Record<string, number>;
  /** Side condition it sets (`reflect`, `lightscreen`, `spikes`) or `''`. */
  sideCondition: string;
  /** Weather it starts (`sunnyday`, `raindance`, `sandstorm`, `hail`) or `''`. */
  weather: string;
  /** Heals the user (Recover, Rest, ...). */
  heals: boolean;
  selfDestructs: boolean;
  /** Move priority bracket (Quick Attack +1). */
  priority: number;
}

/**
 * A read-only view of the battle for heuristic profiles (section 4.6). The
 * runtime fills it from the simulator without touching RNG, so AIs that
 * ignore it (greedy, random) behave exactly as before.
 */
export interface AiView {
  generation: number;
  weather: string;
  self: AiMon;
  foe: AiMon;
  /** The side's other Pokémon still able to battle. */
  bench: AiMon[];
  /** Pokémon left (not fainted) per side, including the active one. */
  selfRemaining: number;
  foeRemaining: number;
  moveInfo: AiMoveInfo[];
  selfSide: string[];
  foeSide: string[];
  /** Type effectiveness multiplier (0 for immunity) in this generation. */
  effectiveness: (attackType: string, defenderTypes: readonly string[]) => number;
}

export interface AiContext {
  moves: ScoredMove[];
  /** A score per original team slot, calculated with the same damage source. */
  switches: { idx: number; moves: ScoredMove[] }[];
  needSwitch: boolean;
  rng: Rng;
  params: Readonly<Record<string, number>>;
  /** Present when the runtime builds the context (heuristic profiles need it). */
  view?: AiView;
}
export type AiProfile = (context: AiContext) => Action;
const profiles = new Map<string, AiProfile>();
export function registerAi(id: string, profile: AiProfile): void {
  if (profiles.has(id)) throw new Error(`AI already registered: ${id}`);
  profiles.set(id, profile);
}
export function getAi(id: string): AiProfile {
  const profile = profiles.get(id);
  if (!profile) throw new Error(`Unknown AI profile: ${id}`);
  return profile;
}
export function expectedDamage(move: ScoredMove): number {
  return (((move.min + move.max) / 2) * move.accuracy) / 100;
}
