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

/**
 * Gen 3+ stat formula (matches the simulator's stored stats). Earlier
 * generations use DVs and stat experience and are not supported yet.
 */
export function calcStats(generation: number, input: StatInput): StatTable {
  if (generation < 3) throw new Error(`Stat calculation for gen${generation} is not supported yet`);
  const nature = NATURES[input.nature.toLowerCase()];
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
