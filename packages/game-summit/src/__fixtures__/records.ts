import type { BattlerView, Outcome, TurnRecord } from '@encore/battle-engine';

export interface CraftOptions {
  turn: number;
  action?: TurnRecord['action'];
  outcome?: Outcome;
  /** Player slots that have fainted. */
  pFainted?: number[];
  /** Trainer slots that have fainted. */
  rFainted?: number[];
  /** HP fraction for every standing player Pokémon (default 1). */
  pHp?: number;
  logHash?: number;
  /** Player PP per move slot (gauntlet snapshots report it). */
  pp?: number[];
}

const MAXHP = 300;

function side(fainted: number[], hpFraction: number, pp?: number[]): BattlerView[] {
  return Array.from({ length: 6 }, (_, slot) => ({
    slot,
    species: `mon${slot}`,
    name: `mon${slot}`,
    hp: fainted.includes(slot) ? 0 : Math.round(MAXHP * hpFraction),
    maxhp: MAXHP,
    status: '',
    fainted: fainted.includes(slot),
    item: '',
    ability: '',
    boosts: {},
    ...(pp ? { pp: [...pp] } : {}),
  }));
}

/** A structurally valid worker record for reducer, score and share tests. */
export function craftRecord(options: CraftOptions): TurnRecord {
  const outcome = options.outcome ?? 'playing';
  return {
    action: options.action ?? { type: 'move', idx: 0 },
    logHash: options.logHash ?? options.turn * 1000,
    outcome,
    snapshot: {
      p: side(options.pFainted ?? [], options.pHp ?? 1, options.pp),
      r: side(options.rFainted ?? [], 1),
      pa: 0,
      ra: 0,
      turn: options.turn,
      outcome,
      needSwitch: false,
      canSwitch: true,
      switches: [],
      moves: [],
    },
  };
}

/** A consistent run of records: turns 1..final.turn - 1 still playing, then `final`. */
export function craftBattle(final: CraftOptions): TurnRecord[] {
  const records = Array.from({ length: final.turn - 1 }, (_, i) => craftRecord({ turn: i + 1 }));
  return [...records, craftRecord(final)];
}
