/** Wire types deliberately do not import the simulator. */
export type ShowdownSeed = [number, number, number, number];
export type Generation = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
export type RulesetId = `gen${Generation}`;
export type Weather = 'sunnyday' | 'raindance' | 'sandstorm' | 'hail' | 'snow';
export type Modifier =
  | { kind: 'levelOverride'; level: number }
  | { kind: 'itemClause' | 'sleepClause' | 'speciesClause' | 'inverse' }
  | { kind: 'startingWeather'; weather: Weather };
export interface BattleSet {
  species: string;
  moves: string[];
  name?: string;
  item?: string;
  ability?: string;
  nature?: string;
  gender?: 'M' | 'F' | '';
  level?: number;
  shiny?: boolean;
  evs?: Partial<Record<'hp' | 'atk' | 'def' | 'spa' | 'spd' | 'spe', number>>;
  ivs?: Partial<Record<'hp' | 'atk' | 'def' | 'spa' | 'spd' | 'spe', number>>;
}
export type Action = { type: 'move' | 'switch'; idx: number } | { type: 'forfeit' };
export type Outcome = 'playing' | 'won' | 'lost' | 'tie';
export interface MoveView {
  id: string;
  name: string;
  pp: number;
  maxpp: number;
  disabled: boolean;
  type: string;
  category: 'Physical' | 'Special' | 'Status';
  power: number;
  accuracy: number | true;
}
/**
 * A player Pokémon's state carried into the next battle of a gauntlet (v2):
 * HP (0 = fainted) and the PP left in each move slot.
 */
export interface CarrySlot {
  hp: number;
  pp: number[];
}
export interface BattlerView {
  slot: number;
  species: string;
  name: string;
  hp: number;
  maxhp: number;
  status: string;
  fainted: boolean;
  item: string;
  ability: string;
  boosts: Record<string, number>;
  /** PP left per move slot (player side, only when the setup asks for `reportPp`). */
  pp?: number[];
}
export interface Snapshot {
  p: BattlerView[];
  r: BattlerView[];
  pa: number;
  ra: number;
  turn: number;
  outcome: Outcome;
  needSwitch: boolean;
  canSwitch: boolean;
  switches: number[];
  moves: MoveView[];
}
export interface TurnRecord {
  action: Action;
  logHash: number;
  snapshot: Snapshot;
  outcome: Outcome;
}
/** Expected damage of one of the player's moves against the active foe (detached forecast). */
export interface MoveForecast {
  idx: number;
  min: number;
  max: number;
  /** Share of the foe's max HP, 0-100. */
  percentMin: number;
  percentMax: number;
  accuracy: number;
  effectiveness: number;
}
export interface Resolution {
  state: Snapshot;
  protocol: string[];
  record: TurnRecord | null;
  /** Present when the setup asks for `forecast`; empty while a switch is required. */
  forecast?: MoveForecast[];
}
export interface BattleSetup {
  engineVersion?: string;
  format: string;
  seed: ShowdownSeed;
  p1: {
    name: string;
    team: BattleSet[];
    lead: number;
    /**
     * Gauntlets: HP and PP carried from the previous battle, by original
     * team slot (null = fresh). Statuses do not carry. The lead must be alive.
     */
    carry?: Array<CarrySlot | null>;
  };
  p2: {
    name: string;
    team: BattleSet[];
    lead?: number;
    ai: { profile: string; params?: Record<string, number>; seed: string };
  };
  /** Engine options produced by the modifier registry. */
  options?: { startingWeather?: Weather };
  /** Defaults to 500; may be lowered by engine consumers/tests. */
  turnCap?: number;
  /** Report the player's PP per move slot in snapshots (gauntlets carry it forward). */
  reportPp?: boolean;
  /**
   * Attach damage forecasts for the player's moves to each resolution.
   * Computed on detached copies: never changes the log or any RNG.
   */
  forecast?: boolean;
}
export type BattleErrorCode =
  | 'illegal_choice'
  | 'replay_rejected'
  | 'engine_crash'
  /** The worker script never loaded (for example a stale chunk after a deploy). */
  | 'engine_unavailable'
  | 'timeout'
  | 'version_mismatch';
