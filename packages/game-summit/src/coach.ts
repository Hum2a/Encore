import { defensiveMultiplier } from './balance.js';
import type {
  CompiledMove,
  CompiledSet,
  FrozenTrainer,
  ModifierConfig,
} from './registry/schemas.js';

/**
 * Coach (S12, section 9 #11): a static lead suggestion with reasons, from type
 * matchups against the trainer's lead (or the whole team when the lead is not
 * fixed) and speed. Pure and simulator-free. Using it is journaled and costs
 * 25 points (`coachUsed`), and the leaderboard marks coached results.
 */
export interface CoachPick {
  slot: number;
  species: string;
  score: number;
  reasons: string[];
}

export interface CoachAdvice {
  /** The foe the advice is about (null: the trainer's lead is not fixed). */
  against: string | null;
  picks: CoachPick[];
}

const damaging = (move: CompiledMove) => move.category !== 'Status' && move.power > 0;

/** Inverse battles flip the chart: immunities and resistances become weaknesses. */
function multiplier(gen: number, defender: CompiledSet, type: string, inverse: boolean): number {
  const m = defensiveMultiplier(gen, defender, type);
  if (!inverse) return m;
  if (m === 0) return 2;
  return 1 / m;
}

function matchup(
  gen: number,
  mon: CompiledSet,
  foe: CompiledSet,
  inverse: boolean,
): { score: number; reasons: string[] } {
  const reasons: string[] = [];
  let score = 0;

  const best = mon.moves
    .filter(damaging)
    .map((move) => ({ move, m: multiplier(gen, foe, move.type, inverse) }))
    .sort((a, b) => b.m - a.m || b.move.power - a.move.power)[0];
  if (best && best.m >= 2) {
    score += best.m >= 4 ? 3 : 2;
    reasons.push(`${best.move.name} hits ${foe.species} super effectively.`);
  } else if (best && best.m < 1) {
    score -= 1;
  }

  const threats = foe.moves.filter(damaging);
  const worst = Math.max(0, ...threats.map((move) => multiplier(gen, mon, move.type, inverse)));
  if (threats.length && worst <= 0.5) {
    score += 2;
    reasons.push(`Resists everything ${foe.species} attacks with.`);
  } else if (threats.length && worst <= 1) {
    score += 1;
    reasons.push(`Takes no super-effective hits from ${foe.species}.`);
  } else if (worst >= 2) {
    score -= worst >= 4 ? 3 : 2;
    const move = threats.find((m) => multiplier(gen, mon, m.type, inverse) === worst)!;
    reasons.push(`Weak to ${foe.species}'s ${move.name}.`);
  }

  if (mon.stats.spe > foe.stats.spe) {
    score += 1;
    reasons.push(`Faster than ${foe.species}.`);
  } else if (mon.stats.spe < foe.stats.spe) {
    reasons.push(`Slower than ${foe.species}.`);
  }
  return { score, reasons };
}

/** Ranked lead suggestions (best first, three at most). */
export function coachAdvice(
  team: readonly CompiledSet[],
  trainer: Pick<FrozenTrainer, 'team' | 'lead'>,
  generation: number,
  modifiers: readonly ModifierConfig[] = [],
): CoachAdvice {
  const inverse = modifiers.some((m) => m.kind === 'inverse');
  const lead = trainer.lead.policy === 'fixed' ? trainer.team[trainer.lead.slot] : undefined;
  const foes = lead ? [lead] : trainer.team;
  const picks = team.map((mon, slot) => {
    const results = foes.map((foe) => matchup(generation, mon, foe, inverse));
    const score = results.reduce((sum, r) => sum + r.score, 0) / results.length;
    const reasons = lead
      ? results[0]!.reasons
      : [`Average matchup across ${foes.length} possible leads: ${score.toFixed(1)}.`];
    return { slot, species: mon.species, score: Math.round(score * 10) / 10, reasons };
  });
  return {
    against: lead?.species ?? null,
    picks: picks.sort((a, b) => b.score - a.score || a.slot - b.slot).slice(0, 3),
  };
}

/**
 * The `pick` offered sets with the best average matchup against the trainer's
 * whole team, best first (the balance bot's draft; ties keep offer order).
 */
export function autoDraft(
  offer: readonly CompiledSet[],
  trainer: Pick<FrozenTrainer, 'team'>,
  generation: number,
  pick: number,
  modifiers: readonly ModifierConfig[] = [],
): number[] {
  const inverse = modifiers.some((m) => m.kind === 'inverse');
  return offer
    .map((mon, i) => ({
      i,
      score:
        trainer.team.reduce((sum, foe) => sum + matchup(generation, mon, foe, inverse).score, 0) /
        Math.max(1, trainer.team.length),
    }))
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .slice(0, pick)
    .map((x) => x.i);
}
