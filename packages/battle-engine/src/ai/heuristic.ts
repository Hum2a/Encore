import {
  expectedDamage,
  type AiContext,
  type AiMon,
  type AiMoveInfo,
  type AiProfile,
  type AiView,
  type ScoredMove,
} from './registry.js';

/**
 * `heuristic`: a port of the Pokémon Trainer Tournament Simulator's rule
 * player (`sim/examples/Simulation-test-1.ts`, MIT), used as the "competent"
 * player in `summit:balance` and by v1.2 trainers. Changes from the original:
 *
 * - It reads the runtime's `AiView` instead of Showdown request objects and
 *   JSON files, and draws randomness only from the seeded AI RNG.
 * - Dynamax and Terastallization are dropped (Gen 3 has neither).
 * - Damage moves are ranked by the engine's forecast (`ScoredMove`, which
 *   already includes STAB, type, abilities, items and accuracy) rather than
 *   the original's base-power x stat-ratio estimate.
 * - Matchups use HP as a fraction; the original added raw HP points x 0.4,
 *   which swamped the type and speed terms.
 *
 * Rule order follows the original: switch out of bad matchups, Fake Out,
 * Explosion when low, screens, hazards and removal, recovery, weather, setup
 * at full HP in a good matchup, status, protect, then the best damage.
 */

const SPEED_TIER_COEFFICIENT = 0.1;
const HP_FRACTION_COEFFICIENT = 0.4;
const SWITCH_OUT_MATCHUP_THRESHOLD = -2;
const SELF_KO_HP_THRESHOLD = 0.3;
const RECOVERY_HP_THRESHOLD = 0.4;
const ACCURACY_SWITCH_THRESHOLD = -3;

const HAZARDS = new Set(['spikes', 'stealthrock', 'toxicspikes', 'stickyweb']);
const HAZARD_REMOVAL = new Set(['rapidspin', 'defog']);
const PROTECT = new Set(['protect', 'detect', 'endure', 'spikyshield', 'banefulbunker']);
const ACCURACY_DROPS = new Set([
  'flash',
  'kinesis',
  'mudslap',
  'sandattack',
  'smokescreen',
  'octazooka',
  'muddywater',
  'mudbomb',
  'mirrorshot',
]);

const hpFraction = (mon: AiMon) => (mon.maxhp > 0 ? mon.hp / mon.maxhp : 0);

/** Best multiplier any of the attacker's types gets against the defender. */
function bestMultiplier(view: AiView, attacker: readonly string[], defender: readonly string[]) {
  return Math.max(...attacker.map((type) => view.effectiveness(type, defender)));
}

/** The original's matchup score for `mon` against `foe` (positive is good). */
export function estimateMatchup(view: AiView, mon: AiMon, foe: AiMon): number {
  let score = bestMultiplier(view, mon.types, foe.types);
  score -= bestMultiplier(view, foe.types, mon.types);
  if (mon.baseStats.spe > foe.baseStats.spe) score += SPEED_TIER_COEFFICIENT;
  else if (foe.baseStats.spe > mon.baseStats.spe) score -= SPEED_TIER_COEFFICIENT;
  score += hpFraction(mon) * HP_FRACTION_COEFFICIENT;
  score -= hpFraction(foe) * HP_FRACTION_COEFFICIENT;
  return score;
}

function bestSwitch(view: AiView, allowed: readonly number[]): AiMon | null {
  const options = view.bench.filter((mon) => allowed.includes(mon.slot) && mon.hp > 0);
  let best: AiMon | null = null;
  let bestScore = -Infinity;
  for (const mon of options) {
    const score = estimateMatchup(view, mon, view.foe);
    if (score > bestScore || (score === bestScore && best && mon.slot < best.slot)) {
      best = mon;
      bestScore = score;
    }
  }
  return best;
}

export function shouldSwitchOut(
  view: AiView,
  allowed: readonly number[],
  threshold = SWITCH_OUT_MATCHUP_THRESHOLD,
): boolean {
  const { self, foe } = view;
  if (self.volatiles.includes('trapped') || self.volatiles.includes('partiallytrapped')) {
    return false;
  }
  const options = view.bench.filter((mon) => allowed.includes(mon.slot) && mon.hp > 0);
  if (!options.some((mon) => estimateMatchup(view, mon, foe) > 0)) return false;
  const b = (stat: string) => self.boosts[stat] ?? 0;
  if (b('accuracy') <= ACCURACY_SWITCH_THRESHOLD) return true;
  if (b('def') <= -3 || b('spd') <= -3) return true;
  const physical = self.baseStats.atk >= self.baseStats.spa;
  if (physical && b('atk') <= -3) return true;
  if (!physical && b('spa') <= -3) return true;
  if (foe.volatiles.includes('perishsong') || self.volatiles.includes('perishsong')) return true;
  return estimateMatchup(view, self, foe) < threshold;
}

/** Whether a status move is worth using now (the original's per-status rules). */
function statusWorthIt(view: AiView, move: AiMoveInfo): boolean {
  const { self, foe } = view;
  if (foe.status || foe.volatiles.length > 0) return false;
  if (hpFraction(foe) <= 0.6 || hpFraction(self) <= 0.5) return false;
  if (view.effectiveness(move.type, foe.types) === 0 && move.category !== 'Status') return false;
  const foeIs = (type: string) => foe.types.includes(type);
  switch (move.status) {
    case 'brn':
      return !foeIs('Fire') && foe.baseStats.atk > 80 && foe.ability !== 'waterveil';
    case 'par':
      return (
        !foeIs('Electric') &&
        !(move.type === 'Electric' && foeIs('Ground')) &&
        foe.baseStats.spe > self.baseStats.spe &&
        foe.ability !== 'limber'
      );
    case 'slp':
      return (
        foe.baseStats.spe > self.baseStats.spe &&
        foe.ability !== 'insomnia' &&
        foe.ability !== 'vitalspirit'
      );
    case 'psn':
    case 'tox':
      return !foeIs('Poison') && !foeIs('Steel') && foe.ability !== 'immunity';
    default:
      break;
  }
  switch (move.volatileStatus) {
    case 'confusion':
      return foe.ability !== 'owntempo';
    case 'leechseed':
      return !foeIs('Grass');
    case 'curse':
      return self.types.includes('Ghost');
    default:
      return false;
  }
}

/** Damage value for a move (forecast expected damage with the original's special cases). */
function damageValue(view: AiView | undefined, scored: ScoredMove): number {
  const info = view?.moveInfo.find((m) => m.idx === scored.idx);
  if (scored.status) return -100;
  let value = expectedDamage(scored);
  if (info?.id === 'fakeout' && !view?.self.firstTurn) value = 0;
  if (info?.selfDestructs) value = 0;
  if (info?.id === 'dreameater' && view?.foe.status !== 'slp') value = -50;
  return value;
}

function move(idx: number) {
  return { type: 'move' as const, idx };
}

export const heuristicAi: AiProfile = (context: AiContext) => {
  const { view, rng } = context;
  const allowed = context.switches.map((s) => s.idx);

  if (context.needSwitch) {
    const best = view ? bestSwitch(view, allowed) : null;
    const idx = best?.slot ?? allowed[0];
    if (idx === undefined) throw new Error('AI has no legal switch');
    return { type: 'switch', idx };
  }

  const usable = context.moves;
  if (usable.length === 0) {
    const fallback = allowed[0];
    if (fallback === undefined) throw new Error('AI has no legal action');
    return { type: 'switch', idx: fallback };
  }
  // Without a view this is greedy-by-forecast.
  if (!view) {
    const best = [...usable].sort(
      (a, b) => damageValue(undefined, b) - damageValue(undefined, a) || a.idx - b.idx,
    )[0]!;
    return move(best.idx);
  }

  // Trainer params (content `ai.params`): `mistake` is the chance of a random
  // legal move instead of the rules; `switchThreshold` is the matchup score
  // below which it switches out (default -2; lower = stubborn). Both default
  // to the competent player, and no RNG is drawn when `mistake` is 0.
  const mistake = context.params.mistake ?? 0;
  if (mistake > 0 && rng.next() < mistake) return move(rng.pick(usable).idx);
  const threshold = context.params.switchThreshold ?? SWITCH_OUT_MATCHUP_THRESHOLD;
  // `sharp` (the hard difficulty tier): take a sure KO before any utility
  // rule or switch. A sure KO is a damaging move whose lowest roll covers the
  // foe's HP at 90% accuracy or better; the most accurate, then highest
  // priority, then lowest slot wins. Draws no RNG.
  if (context.params.sharp) {
    const sure = usable
      .filter((m) => !m.status && m.min >= m.targetHp && m.accuracy >= 90 && m.effectiveness > 0)
      .filter((m) => {
        const info = view.moveInfo.find((i) => i.idx === m.idx);
        return !info?.selfDestructs && !(info?.id === 'fakeout' && !view.self.firstTurn);
      })
      .sort((a, b) => {
        const pa = view.moveInfo.find((i) => i.idx === a.idx)?.priority ?? 0;
        const pb = view.moveInfo.find((i) => i.idx === b.idx)?.priority ?? 0;
        return b.accuracy - a.accuracy || pb - pa || a.idx - b.idx;
      });
    if (sure[0]) return move(sure[0].idx);
  }

  const { self, foe } = view;
  const info = (idx: number) => view.moveInfo.find((m) => m.idx === idx)!;
  const options = usable.map((scored) => ({ scored, info: info(scored.idx) }));
  const lastOne = view.selfRemaining <= 1;

  if (!lastOne && shouldSwitchOut(view, allowed, threshold)) {
    const best = bestSwitch(view, allowed);
    if (best) return { type: 'switch', idx: best.slot };
  }

  const first = (pred: (m: AiMoveInfo, s: ScoredMove) => boolean) =>
    options.find(({ info: m, scored }) => pred(m, scored));
  const pick =
    // Fake Out on the first turn out.
    first((m, s) => m.id === 'fakeout' && self.firstTurn && s.effectiveness > 0) ??
    // Explosion when low and the foe is healthy.
    first(
      (m, s) =>
        m.selfDestructs &&
        hpFraction(self) < SELF_KO_HP_THRESHOLD &&
        hpFraction(foe) > 0.5 &&
        s.effectiveness > 0,
    ) ??
    // Screens against the foe's stronger attacking side.
    first(
      (m) =>
        m.sideCondition === 'lightscreen' &&
        !view.selfSide.includes('lightscreen') &&
        foe.baseStats.spa > foe.baseStats.atk,
    ) ??
    first(
      (m) =>
        m.sideCondition === 'reflect' &&
        !view.selfSide.includes('reflect') &&
        foe.baseStats.atk > foe.baseStats.spa,
    ) ??
    // Hazards with three or more foes left; removal with two or more of ours.
    first(
      (m) =>
        HAZARDS.has(m.sideCondition) &&
        view.foeRemaining >= 3 &&
        !view.foeSide.some((c) => HAZARDS.has(c)),
    ) ??
    first(
      (m) =>
        HAZARD_REMOVAL.has(m.id) &&
        view.selfRemaining >= 2 &&
        view.selfSide.some((c) => HAZARDS.has(c)),
    ) ??
    // Recovery when low.
    first((m) => m.heals && hpFraction(self) < RECOVERY_HP_THRESHOLD) ??
    // Weather that is not already up.
    first((m) => m.weather !== '' && m.weather !== view.weather) ??
    // Setup at full HP in a good matchup, until stats are maxed.
    (hpFraction(self) === 1 && estimateMatchup(view, self, foe) > 0
      ? first(
          (m) =>
            Object.keys(m.selfBoosts).length > 0 &&
            Object.keys(m.selfBoosts).some((stat) => (self.boosts[stat] ?? 0) < 6) &&
            !(m.id === 'curse' && self.types.includes('Ghost')),
        )
      : undefined) ??
    // Status the foe when it is healthy and unstatused.
    first((m) => m.category === 'Status' && statusWorthIt(view, m)) ??
    // Accuracy drops in a good matchup.
    (hpFraction(self) === 1 && estimateMatchup(view, self, foe) > 0
      ? first(
          (m) => ACCURACY_DROPS.has(m.id) && (foe.boosts.accuracy ?? 0) > ACCURACY_SWITCH_THRESHOLD,
        )
      : undefined) ??
    // Protect to stall a statused foe (not twice in a row).
    first((m) => PROTECT.has(m.id) && foe.status !== '' && !PROTECT.has(self.lastMove));
  if (pick) return move(pick.scored.idx);

  // Damage: the best forecast value, lowest slot on ties.
  const ranked = [...options].sort(
    (a, b) =>
      damageValue(view, b.scored) - damageValue(view, a.scored) || a.scored.idx - b.scored.idx,
  );
  const best = ranked[0]!;
  if (damageValue(view, best.scored) > 0) return move(best.scored.idx);
  // Nothing useful: a random legal move, as the original did.
  return move(rng.pick(options).scored.idx);
};
