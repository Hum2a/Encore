export const STAT_IDS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'] as const;
export type StatId = (typeof STAT_IDS)[number];
export type StatTable = Record<StatId, number>;

const STAT_LABELS: Record<StatId, string> = {
  hp: 'HP',
  atk: 'Atk',
  def: 'Def',
  spa: 'SpA',
  spd: 'SpD',
  spe: 'Spe',
};

/** Export-format label (`SpA`) for a stat id. */
export function statLabel(stat: StatId): string {
  return STAT_LABELS[stat];
}

/** Parse an export-format label (`SpA`, `spa`, `HP`) into a stat id. */
export function statFromLabel(label: string): StatId | null {
  const id = label.trim().toLowerCase();
  return (STAT_IDS as readonly string[]).includes(id) ? (id as StatId) : null;
}

type NatureEffect = readonly [plus: StatId, minus: StatId] | null;

/** The 25 natures (Gen 3+). Neutral natures have no effect. */
export const NATURES: Readonly<Record<string, NatureEffect>> = {
  hardy: null,
  lonely: ['atk', 'def'],
  brave: ['atk', 'spe'],
  adamant: ['atk', 'spa'],
  naughty: ['atk', 'spd'],
  bold: ['def', 'atk'],
  docile: null,
  relaxed: ['def', 'spe'],
  impish: ['def', 'spa'],
  lax: ['def', 'spd'],
  timid: ['spe', 'atk'],
  hasty: ['spe', 'def'],
  serious: null,
  jolly: ['spe', 'spa'],
  naive: ['spe', 'spd'],
  modest: ['spa', 'atk'],
  mild: ['spa', 'def'],
  quiet: ['spa', 'spe'],
  bashful: null,
  rash: ['spa', 'spd'],
  calm: ['spd', 'atk'],
  gentle: ['spd', 'def'],
  sassy: ['spd', 'spe'],
  careful: ['spd', 'spa'],
  quirky: null,
};

export function isNature(name: string): boolean {
  return Object.hasOwn(NATURES, name.toLowerCase());
}

export function fillStats(partial: Partial<StatTable>, fallback: number): StatTable {
  return {
    hp: partial.hp ?? fallback,
    atk: partial.atk ?? fallback,
    def: partial.def ?? fallback,
    spa: partial.spa ?? fallback,
    spd: partial.spd ?? fallback,
    spe: partial.spe ?? fallback,
  };
}

export function baseStatTotal(base: StatTable): number {
  return STAT_IDS.reduce((sum, stat) => sum + base[stat], 0);
}

export interface StatInput {
  base: StatTable;
  ivs: StatTable;
  evs: StatTable;
  level: number;
  nature: string;
  /** Shedinja and friends: max HP is always 1. */
  fixedHp?: number;
}

/** Gen 1-2 sets default to max DVs (IV 30 = DV 15) and max stat experience (EV 252). */
export const GB_DEFAULT_IV = 30;
export const GB_DEFAULT_EV = 252;

/**
 * Stat formula matching the simulator's stored stats. Gen 3+ uses IVs, EVs
 * and natures. Gen 1-2 have no natures; the simulator stores DVs as even IVs
 * (IV = 2 x DV) and stat experience as EVs (252 = max), so the same core
 * formula applies with the nature left out.
 */
export function calcStats(generation: number, input: StatInput): StatTable {
  const nature = generation <= 2 ? null : NATURES[input.nature.toLowerCase()];
  if (nature === undefined) throw new Error(`Unknown nature: ${input.nature}`);
  const core = (stat: StatId) =>
    Math.floor(
      ((2 * input.base[stat] + input.ivs[stat] + Math.floor(input.evs[stat] / 4)) * input.level) /
        100,
    );
  const out = {} as StatTable;
  for (const stat of STAT_IDS) {
    if (stat === 'hp') {
      out.hp = input.fixedHp ?? core('hp') + input.level + 10;
      continue;
    }
    let value = core(stat) + 5;
    if (nature?.[0] === stat) value = Math.floor((value * 110) / 100);
    if (nature?.[1] === stat) value = Math.floor((value * 90) / 100);
    out[stat] = value;
  }
  return out;
}
/** Display the stage multiplier before other effects and generation-specific rounding. */
export function statStageMultiplier(stat: string, stage: number, generation: number): number {
  const bounded = Math.max(-6, Math.min(6, Math.trunc(stage)));
  const accuracy = stat === 'accuracy' || stat === 'evasion';
  if (generation === 1) {
    return [0.25, 0.28, 0.33, 0.4, 0.5, 0.66, 1, 1.5, 2, 2.5, 3, 3.5, 4][bounded + 6]!;
  }
  if (generation === 2 && accuracy) {
    return bounded >= 0
      ? [1, 1.33, 1.66, 2, 2.33, 2.66, 3][bounded]!
      : [1, 0.75, 0.6, 0.5, 0.43, 0.36, 0.33][-bounded]!;
  }
  const base = accuracy ? 3 : 2;
  return bounded >= 0 ? (base + bounded) / base : base / (base - bounded);
}
