import type { CompiledMove, CompiledSet, FrozenTrainer } from './registry/schemas.js';
import { attackingTypes, typeEffectiveness } from './type-chart.js';

/**
 * Static, pure fair-day checks (section 4.3). They reject teams that are
 * obviously unfair against the trainer; simulated balance runs offline.
 * Each check has a weight; the score is the sum of passed weights (0-100).
 */
export interface BalanceCheck {
  readonly id: BalanceCheckId;
  readonly passed: boolean;
  readonly weight: number;
  readonly detail: string;
}
export type BalanceCheckId =
  'lead-answer' | 'no-shared-4x' | 'special-wall-physical' | 'coverage' | 'no-stacked-weakness';

export interface BalanceReport {
  readonly passed: boolean;
  /** 0-100: sum of the weights of passed checks. */
  readonly score: number;
  readonly checks: readonly BalanceCheck[];
}

export const BALANCE_WEIGHTS: Readonly<Record<BalanceCheckId, number>> = {
  'lead-answer': 30,
  'no-shared-4x': 25,
  'special-wall-physical': 20,
  coverage: 15,
  'no-stacked-weakness': 10,
};

/** Abilities that make a Pokémon immune to an attacking type (Gen 3). */
const ABILITY_IMMUNITY: Readonly<Record<string, string>> = {
  levitate: 'Ground',
  voltabsorb: 'Electric',
  waterabsorb: 'Water',
  flashfire: 'Fire',
};

/** Physical attacks of at least this power count as an option into a special wall. */
const WALL_BREAKER_POWER = 70;
/** A trainer Pokémon is a special wall when base SpD >= 90 and >= 1.3x base Def. */
const isSpecialWall = (set: CompiledSet) =>
  set.baseStats.spd >= 90 && set.baseStats.spd >= 1.3 * set.baseStats.def;

const damaging = (move: CompiledMove) => move.category !== 'Status' && move.power > 0;

/** Multiplier a defender takes from an attacking type, including ability immunities. */
export function defensiveMultiplier(
  gen: number,
  defender: CompiledSet,
  attackType: string,
): number {
  if (ABILITY_IMMUNITY[defender.ability.id] === attackType) return 0;
  return typeEffectiveness(gen, attackType, defender.types);
}

function hasSuperEffective(gen: number, attacker: CompiledSet, target: CompiledSet): boolean {
  return attacker.moves.some(
    (move) => damaging(move) && defensiveMultiplier(gen, target, move.type) >= 2,
  );
}

/** Attacking types that get STAB from the user. */
function stabTypes(set: CompiledSet): string[] {
  return [
    ...new Set(
      set.moves.filter((m) => damaging(m) && set.types.includes(m.type)).map((m) => m.type),
    ),
  ];
}

const label = (set: CompiledSet) => set.id;

export function checkBalance(
  team: readonly CompiledSet[],
  trainer: Pick<FrozenTrainer, 'team' | 'lead'>,
  generation: number,
  options: { offer?: boolean } = {},
): BalanceReport {
  const gen = generation;
  const foes = trainer.team;
  const checks: BalanceCheck[] = [];
  const add = (id: BalanceCheckId, passed: boolean, detail: string) =>
    checks.push({ id, passed, weight: BALANCE_WEIGHTS[id], detail });

  // 1. Someone answers the trainer's lead: takes at most neutral damage from
  //    all of its attacks, and either hits it super effectively or is immune
  //    to its STAB.
  const lead = trainer.lead.policy === 'fixed' ? foes[trainer.lead.slot] : undefined;
  if (!lead) {
    add('lead-answer', true, 'Trainer lead is not fixed; skipped.');
  } else {
    const leadTypes = [...new Set(lead.moves.filter(damaging).map((m) => m.type))];
    const leadStab = stabTypes(lead);
    const answers = team.filter(
      (member) =>
        leadTypes.every((type) => defensiveMultiplier(gen, member, type) <= 1) &&
        (hasSuperEffective(gen, member, lead) ||
          (leadStab.length > 0 &&
            leadStab.every((t) => defensiveMultiplier(gen, member, t) === 0))),
    );
    add(
      'lead-answer',
      answers.length > 0,
      answers.length
        ? `Answers to ${label(lead)}: ${answers.map(label).join(', ')}.`
        : `Nothing answers ${label(lead)}.`,
    );
  }

  // 2. No two team members share a 4x weakness to one of the trainer's STAB attacks.
  const shared: string[] = [];
  for (const type of new Set(foes.flatMap(stabTypes))) {
    const weak = team.filter((member) => defensiveMultiplier(gen, member, type) >= 4);
    if (weak.length >= 2) shared.push(`${type} (${weak.map(label).join(', ')})`);
  }
  add(
    'no-shared-4x',
    options.offer || shared.length === 0,
    options.offer
      ? 'Draft offer: the player builds the team; skipped.'
      : shared.length
        ? `Shared 4x weakness to ${shared.join('; ')}.`
        : 'No shared 4x weakness.',
  );

  // 3. At least two physical options into every special wall (e.g. Snorlax).
  const short: string[] = [];
  for (const wall of foes.filter(isSpecialWall)) {
    const options = team.filter((member) =>
      member.moves.some(
        (move) =>
          move.category === 'Physical' &&
          move.power >= WALL_BREAKER_POWER &&
          defensiveMultiplier(gen, wall, move.type) >= 1,
      ),
    );
    if (options.length < 2) short.push(`${label(wall)} (${options.length})`);
  }
  add(
    'special-wall-physical',
    short.length === 0,
    short.length
      ? `Fewer than two physical options into ${short.join(', ')}.`
      : 'Two or more physical options into every special wall.',
  );

  // 4. Super-effective coverage on at least four of the trainer's six.
  const covered = foes.filter((foe) => team.some((member) => hasSuperEffective(gen, member, foe)));
  const needed = Math.min(4, foes.length);
  add(
    'coverage',
    covered.length >= needed,
    `Super-effective coverage on ${covered.length} of ${foes.length}.`,
  );

  // 5. No attacking type that four or more team members are weak to.
  const stacked = attackingTypes(gen).filter(
    (type) => team.filter((member) => defensiveMultiplier(gen, member, type) >= 2).length >= 4,
  );
  add(
    'no-stacked-weakness',
    options.offer || stacked.length === 0,
    options.offer
      ? 'Draft offer: the player builds the team; skipped.'
      : stacked.length
        ? `Four or more weak to ${stacked.join(', ')}.`
        : 'No stacked weakness.',
  );

  const score = checks.reduce((sum, check) => sum + (check.passed ? check.weight : 0), 0);
  return { passed: checks.every((c) => c.passed), score, checks };
}
